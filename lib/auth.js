const crypto = require("node:crypto");
const { AdminSession } = require("./models");
const { connectDb } = require("./db");

const COOKIE_NAME = "popstore_admin";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_LENGTH = 200;

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function parseCookies(header = "") {
  const cookies = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

function isSecureRequest(req) {
  return Boolean(req.secure || req.get("x-forwarded-proto") === "https");
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validatePassword(password) {
  if (typeof password !== "string") {
    return "Enter a password.";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return "Password is too long.";
  }
  return null;
}

function validateCredentials(email, password) {
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return "Enter a valid email address.";
  }
  return validatePassword(password);
}

async function createSession(adminId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await AdminSession.create({ tokenHash: hashToken(token), adminId, expiresAt });
  return { token, expiresAt };
}

function setSessionCookie(req, res, token, expiresAt) {
  const secure = isSecureRequest(req);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `SameSite=${secure ? "None" : "Lax"}`,
    `Expires=${expiresAt.toUTCString()}`,
  ];
  if (secure) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(req, res) {
  const secure = isSecureRequest(req);
  const parts = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    `SameSite=${secure ? "None" : "Lax"}`,
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ];
  if (secure) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

function readSessionToken(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  return typeof token === "string" && token.length >= 32 ? token : null;
}

async function getSessionAdmin(req) {
  const token = readSessionToken(req);
  if (!token) return null;
  const session = await AdminSession.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;
  return session.adminId.toString();
}

async function destroySession(req) {
  const token = readSessionToken(req);
  if (token) {
    await AdminSession.deleteOne({ tokenHash: hashToken(token) });
  }
}

async function requireAdmin(req, res, next) {
  try {
    await connectDb();
    const adminId = await getSessionAdmin(req);
    if (!adminId) {
      return res.status(401).json({ error: "Sign in to continue." });
    }
    req.adminId = adminId;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  COOKIE_NAME,
  SESSION_TTL_MS,
  normalizeEmail,
  validatePassword,
  validateCredentials,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  getSessionAdmin,
  destroySession,
  requireAdmin,
};
