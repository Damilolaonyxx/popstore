const path = require("node:path");
const express = require("express");
const bcrypt = require("bcryptjs");
require("dotenv").config({ path: path.join(__dirname, ".env.development.local") });

const { connectDb } = require("./lib/db");
const { Admin, AdminSession } = require("./lib/models");
const {
  normalizeEmail,
  validatePassword,
  validateCredentials,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  getSessionAdmin,
  destroySession,
  requireAdmin,
} = require("./lib/auth");
const catalogRouter = require("./lib/catalog");

const app = express();
const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 4173;
const BCRYPT_ROUNDS = 12;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const timingGuardHash = bcrypt.hashSync("popstore-timing-guard", BCRYPT_ROUNDS);
const loginAttempts = new Map();
const passwordAttempts = new Map();

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy-Report-Only",
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'",
  );
  if (req.secure || req.get("x-forwarded-proto") === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=63072000");
  }
  if (req.path.startsWith("/admin") || req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
  }
  next();
});

app.use(express.json({ limit: "10kb" }));

function clientKey(req, email) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  return `${ip}:${email}`;
}

function isRateLimited(key, store = loginAttempts) {
  const entry = store.get(key);
  if (!entry) return false;
  if (entry.resetAt < Date.now()) {
    store.delete(key);
    return false;
  }
  return entry.count >= LOGIN_MAX_ATTEMPTS;
}

function recordFailedAttempt(key, store = loginAttempts) {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
  if (store.size > 5000) {
    for (const [k, v] of store) {
      if (v.resetAt < now) store.delete(k);
    }
  }
}

const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get(
  "/api/admin/session",
  handle(async (req, res) => {
    await connectDb();
    const setupRequired = (await Admin.countDocuments({})) === 0;
    const adminId = await getSessionAdmin(req);
    let email = null;
    if (adminId) {
      const admin = await Admin.findById(adminId).select("email").lean();
      email = admin?.email ?? null;
    }
    res.json({ setupRequired, authenticated: Boolean(email), email });
  }),
);

app.post(
  "/api/admin/setup",
  handle(async (req, res) => {
    await connectDb();
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const problem = validateCredentials(email, password);
    if (problem) return res.status(400).json({ error: problem });

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    let admin;
    try {
      admin = await Admin.create({ email, passwordHash, bootstrapKey: "primary" });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ error: "Admin setup is already complete. Sign in instead." });
      }
      throw error;
    }

    const { token, expiresAt } = await createSession(admin._id);
    setSessionCookie(req, res, token, expiresAt);
    res.status(201).json({ email: admin.email });
  }),
);

app.post(
  "/api/admin/login",
  handle(async (req, res) => {
    await connectDb();
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const key = clientKey(req, email);

    if (isRateLimited(key)) {
      return res.status(429).json({ error: "Too many attempts. Wait a few minutes and try again." });
    }

    const admin = email ? await Admin.findOne({ email }) : null;
    const passwordMatches = await bcrypt.compare(
      password,
      admin?.passwordHash ?? timingGuardHash,
    );

    if (!admin || !passwordMatches) {
      recordFailedAttempt(key);
      return res.status(401).json({ error: "Incorrect email or password." });
    }

    loginAttempts.delete(key);
    const { token, expiresAt } = await createSession(admin._id);
    setSessionCookie(req, res, token, expiresAt);
    await Admin.updateOne({ _id: admin._id }, { lastLoginAt: new Date() });
    res.json({ email: admin.email });
  }),
);

app.post(
  "/api/admin/logout",
  handle(async (req, res) => {
    await connectDb();
    await destroySession(req);
    clearSessionCookie(req, res);
    res.status(204).end();
  }),
);

app.post(
  "/api/admin/change-password",
  requireAdmin,
  handle(async (req, res) => {
    const admin = await Admin.findById(req.adminId);
    if (!admin) {
      clearSessionCookie(req, res);
      return res.status(401).json({ error: "Sign in to continue." });
    }

    const key = req.adminId;
    if (isRateLimited(key, passwordAttempts)) {
      return res.status(429).json({ error: "Too many attempts. Wait a few minutes and try again." });
    }

    const currentPassword =
      typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";

    const passwordProblem = validatePassword(newPassword);
    if (passwordProblem) return res.status(400).json({ error: passwordProblem });

    const currentMatches = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!currentMatches) {
      recordFailedAttempt(key, passwordAttempts);
      return res.status(401).json({ error: "Current password is incorrect." });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: "Choose a new password that differs from your current one." });
    }

    admin.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await admin.save();
    await AdminSession.deleteMany({ adminId: admin._id });
    const { token, expiresAt } = await createSession(admin._id);
    setSessionCookie(req, res, token, expiresAt);
    passwordAttempts.delete(key);
    res.json({ message: "Password updated. Other devices have been signed out." });
  }),
);

app.use("/api", catalogRouter);

const PUBLIC_ADMIN_ASSET = /^\/admin\/(css|js)\//;

function isPublicAdminPath(pathname) {
  return (
    pathname === "/admin/login" ||
    pathname === "/admin/login.html" ||
    PUBLIC_ADMIN_ASSET.test(pathname)
  );
}

app.use(
  handle(async (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (!req.path.startsWith("/admin")) return next();
    if (isPublicAdminPath(req.path)) return next();
    if (!(await getSessionAdmin(req))) {
      return res.redirect(302, "/admin/login.html");
    }
    return next();
  }),
);

app.use(
  express.static(ROOT, {
    extensions: ["html"],
    setHeaders(res, filePath) {
      if (filePath.startsWith(path.join(ROOT, "admin"))) {
        res.setHeader("Cache-Control", "no-store");
      }
    },
  }),
);

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Not found" });
  }
  res.status(404).type("text/plain").send("Not found");
});

app.use((error, req, res, _next) => {
  console.error("[popstore] request failed:", error?.message ?? error);
  if (res.headersSent) return;
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body" });
  }
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ error: "Image is too large. Upload one under 4 MB." });
  }
  if (req.path.startsWith("/api/")) {
    return res.status(500).json({ error: "Server error" });
  }
  res.status(500).type("text/plain").send("Server error");
});

if (require.main === module) {
  connectDb()
    .then(() => console.log("[popstore] connected to MongoDB Atlas"))
    .catch((error) => console.error("[popstore] database connection failed:", error.message));
  app.listen(PORT, "0.0.0.0", () => console.log(`[popstore] listening on port ${PORT}`));
}

module.exports = app;
