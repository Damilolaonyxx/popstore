const { Admin } = require("./models");

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const FALLBACK_ADMIN_EMAIL = "Bolajianifowose665@gmail.com";
const FALLBACK_CLIENT_URL = "https://popstore.fit";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatAmount(value) {
  return Number.isFinite(value) ? `₦${new Intl.NumberFormat("en-NG").format(value)}` : "Price on request";
}

function siteUrl() {
  return (process.env.CLIENT_URL || FALLBACK_CLIENT_URL).trim().replace(/\/+$/, "");
}

const FALLBACK_SENDER = "PopStore Orders <onboarding@resend.dev>";

function senderAddresses() {
  const explicit = (process.env.EMAIL_FROM || "").trim();
  if (explicit) return [explicit];
  const domain = (process.env.RESEND_EMAIL_DOMAIN || "").trim();
  const addresses = [];
  if (domain) addresses.push(`PopStore Orders <orders@${domain}>`);
  addresses.push(FALLBACK_SENDER);
  return [...new Set(addresses)];
}

async function resolveAdminEmail() {
  const configured = (process.env.ADMIN_EMAIL || "").trim();
  if (configured) return configured;
  try {
    const admin = await Admin.findOne().sort({ createdAt: 1 }).select("email").lean();
    if (admin?.email) return admin.email;
  } catch {
    // Fall back to the store's published contact address below.
  }
  return FALLBACK_ADMIN_EMAIL;
}

function absoluteImageUrl(value) {
  if (/^https?:\/\//i.test(value)) return value;
  return `${siteUrl()}${value.startsWith("/") ? "" : "/"}${value}`;
}

function buildOrderEmail(order) {
  const reference = order.reference;
  const submittedAt = new Date(order.createdAt || Date.now()).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });
  const adminUrl = `${siteUrl()}/admin/orders?order=${encodeURIComponent(reference)}`;
  const subject = `New Order Received — PopStore #${reference}`;

  const rows = [
    ["Order Reference", `#${reference}`],
    ["Customer Name", order.customerName],
    ["Phone Number", order.phone],
    ["Product Name", order.productName],
    ["Product Description", order.productDescription || "—"],
    ["Quantity", String(order.quantity)],
  ];
  if (order.size) rows.push(["Size", order.size]);
  if (order.colour) rows.push(["Colour", order.colour]);
  rows.push(
    ["Order Total", formatAmount(order.total)],
    ["Delivery Address", order.address],
    ["Additional Notes", order.notes || "—"],
    ["Submitted", submittedAt],
  );

  const rowHtml = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="width:38%;padding:10px 14px;border-bottom:1px solid #ebdcc3;font-size:12px;font-weight:700;color:#582308;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ebdcc3;font-size:13px;color:#31170a;vertical-align:top;">${escapeHtml(value).replace(/\n/g, "<br>")}</td>
        </tr>`,
    )
    .join("");

  const imageUrl = order.customImageUrl ? absoluteImageUrl(order.customImageUrl) : "";
  const referenceImageHtml = imageUrl
    ? `
        <p style="margin:18px 0 8px;font-size:11px;font-weight:700;letter-spacing:1px;color:#582308;">CUSTOMER REFERENCE IMAGE</p>
        <p style="margin:0 0 10px;font-size:13px;">
          <a href="${escapeHtml(imageUrl)}" target="_blank" rel="noopener" style="color:#582308;font-weight:700;">View uploaded reference image</a>
        </p>
        <p style="margin:0 0 18px;">
          <img src="${escapeHtml(imageUrl)}" alt="Customer reference image" width="320" style="display:block;max-width:100%;border:1px solid #ebdcc3;border-radius:12px;">
        </p>`
    : "";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background:#f7f5ea;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:620px;margin:0 auto;overflow:hidden;border:1px solid #ebdcc3;border-radius:20px;background:#fffdf6;">
      <div style="padding:22px 26px;background:#582308;color:#f7f5ea;">
        <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:2px;">POPSTORE</p>
        <h1 style="margin:0;font-size:22px;color:#f7f5ea;">New Order Received</h1>
        <p style="margin:6px 0 0;font-size:13px;color:#ebdcc3;">Order #${escapeHtml(reference)}</p>
      </div>
      <div style="padding:22px 26px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;border:1px solid #ebdcc3;border-radius:12px;">
          ${rowHtml}
        </table>
        ${referenceImageHtml}
        <p style="margin:20px 0 0;">
          <a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#582308;color:#f7f5ea;font-size:13px;font-weight:700;text-decoration:none;">View Order in Admin Dashboard</a>
        </p>
      </div>
    </div>
  </body>
</html>`;

  const text = [
    `New Order Received — PopStore #${reference}`,
    "",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ...(imageUrl ? [`Reference Image: ${imageUrl}`] : []),
    "",
    `View in admin dashboard: ${adminUrl}`,
  ].join("\n");

  return { subject, html, text };
}

async function sendOrderNotification(order, recipientEmail) {
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  if (!apiKey) {
    return { status: "skipped", error: "RESEND_API_KEY is not configured." };
  }
  const recipient = recipientEmail || (await resolveAdminEmail());
  if (!recipient) {
    return { status: "skipped", error: "No admin recipient email is configured." };
  }

  const { subject, html, text } = buildOrderEmail(order);
  const senders = senderAddresses();
  let lastFailure = null;

  for (let index = 0; index < senders.length; index += 1) {
    const isLastSender = index === senders.length - 1;
    try {
      const response = await fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: senders[index],
          to: [recipient],
          subject,
          html,
          text,
        }),
      });
      if (response.ok) {
        if (index > 0) {
          console.warn(
            `[popstore] order notification sent from fallback sender "${senders[index]}" for ${order.reference}; verify the sending domain to use "${senders[0]}".`,
          );
        }
        return { status: "sent", error: "" };
      }
      let detail = "";
      try {
        const payload = await response.json();
        detail = payload?.message || payload?.error?.message || "";
      } catch {
        detail = "";
      }
      lastFailure = {
        status: "failed",
        error: `Resend responded ${response.status}${detail ? `: ${detail}` : ""}`,
      };
      if (isLastSender || !/not verified|verify.*domain|domain.*verif/i.test(detail)) {
        return lastFailure;
      }
    } catch (error) {
      return { status: "failed", error: error?.message || "Resend request failed." };
    }
  }

  return lastFailure ?? { status: "failed", error: "Resend request failed." };
}

module.exports = { buildOrderEmail, resolveAdminEmail, sendOrderNotification };
