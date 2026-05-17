const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
]);

const HIGH_RISK_TLDS = [".xyz", ".top", ".click", ".work", ".buzz", ".icu"];

const KNOWN_SCAM_DOMAINS = new Set([
  "global-hr-recruit.com",
  "talent-acquisition-team.net",
  "remote-jobs-hiring.xyz",
]);

module.exports = function domainRiskLookup(domain = "") {
  const normalized = domain.trim().toLowerCase();
  const flags = [];
  let riskPoints = 0;

  if (!normalized) {
    return { riskPoints: 20, flags: ["No email domain provided"], level: "high" };
  }

  if (KNOWN_SCAM_DOMAINS.has(normalized)) {
    riskPoints += 50;
    flags.push("Domain appears in known scam recruiter database");
  }

  if (FREE_EMAIL_DOMAINS.has(normalized)) {
    riskPoints += 15;
    flags.push("Recruiter uses a free email provider instead of corporate domain");
  }

  for (const tld of HIGH_RISK_TLDS) {
    if (normalized.endsWith(tld)) {
      riskPoints += 20;
      flags.push(`High-risk TLD (${tld}) on recruiting domain`);
      break;
    }
  }

  if (/(career|hiring|jobs|talent|recruit)/i.test(normalized) && normalized.length < 18) {
    riskPoints += 10;
    flags.push("Short domain with recruiting keywords — common in impersonation");
  }

  const level =
    riskPoints >= 40 ? "high" : riskPoints >= 20 ? "medium" : "low";

  return { riskPoints, flags, level, domain: normalized };
};

module.exports.FREE_EMAIL_DOMAINS = FREE_EMAIL_DOMAINS;
