const dns = require("dns").promises;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "10minutemail.com",
  "yopmail.com",
  "throwaway.email",
  "getnada.com",
  "sharklasers.com",
  "trashmail.com",
  "fakeinbox.com",
]);

function parseEmail(email = "") {
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(trimmed)) {
    return { valid: false, local: "", domain: "", reason: "Invalid email format" };
  }

  const [, local, domain] = trimmed.match(/^([^@]+)@(.+)$/) || [];
  return { valid: true, local, domain, email: trimmed };
}

async function checkMxRecords(domain) {
  try {
    const records = await dns.resolveMx(domain);
    return {
      hasMx: Array.isArray(records) && records.length > 0,
      records: records || [],
    };
  } catch {
    return { hasMx: false, records: [] };
  }
}

module.exports = async function validateEmail(email = "") {
  const parsed = parseEmail(email);

  if (!parsed.valid) {
    return {
      valid: false,
      disposable: false,
      hasMx: false,
      flags: [parsed.reason],
    };
  }

  const flags = [];
  const disposable = DISPOSABLE_DOMAINS.has(parsed.domain);

  if (disposable) {
    flags.push("Disposable email provider detected");
  }

  if (/^(hr|recruiter|hiring|jobs)@/i.test(parsed.email)) {
    flags.push("Generic recruiting mailbox pattern");
  }

  const mx = await checkMxRecords(parsed.domain);

  if (!mx.hasMx) {
    flags.push("Domain has no MX records — email may not be deliverable");
  }

  return {
    valid: true,
    email: parsed.email,
    domain: parsed.domain,
    disposable,
    hasMx: mx.hasMx,
    mxRecords: mx.records,
    flags,
  };
};

module.exports.parseEmail = parseEmail;
module.exports.DISPOSABLE_DOMAINS = DISPOSABLE_DOMAINS;
