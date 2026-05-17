const crypto = require("crypto");

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
]);

function slugify(name = "") {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "company";
}

function normalizeEmail(email = "") {
  return email.trim().toLowerCase();
}

function extractDomain(email = "", website = "") {
  const normalized = normalizeEmail(email);
  if (normalized.includes("@")) {
    return normalized.split("@")[1] || "";
  }
  if (website) {
    try {
      const url = website.startsWith("http") ? website : `https://${website}`;
      return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      return website.replace(/^www\./, "").toLowerCase();
    }
  }
  return "";
}

function hashPhone(phone = "") {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return crypto.createHash("sha256").update(digits).digest("hex").slice(0, 32);
}

function isCorporateDomain(domain) {
  return domain && !FREE_EMAIL_DOMAINS.has(domain.toLowerCase());
}

module.exports = {
  FREE_EMAIL_DOMAINS,
  slugify,
  normalizeEmail,
  extractDomain,
  hashPhone,
  isCorporateDomain,
};
