const KNOWN_SCAM_RECRUITERS = [
  { pattern: /jessica\s+martinez/i, reason: "Name linked to repeated WFH scam reports" },
  { pattern: /david\s+chen\s+hr/i, reason: "Known impersonation pattern" },
  { pattern: /global\s+talent\s+solutions/i, reason: "Fake agency name in scam database" },
];

const GENERIC_SCAM_PHONES = [
  /^\+1\s?800/, // toll-free only contact
];

module.exports = function recruiterPatternEngine({
  name = "",
  email = "",
  phone = "",
  company = "",
  jobUrl = "",
}) {
  const flags = [];
  let riskPoints = 0;

  const combined = `${name} ${email} ${phone} ${company} ${jobUrl}`.toLowerCase();

  for (const entry of KNOWN_SCAM_RECRUITERS) {
    if (entry.pattern.test(combined)) {
      flags.push(entry.reason);
      riskPoints += 30;
    }
  }

  if (name && /^(hr|recruiter|hiring team|talent acquisition)$/i.test(name.trim())) {
    flags.push("Generic recruiter name without identifiable person");
    riskPoints += 15;
  }

  if (company && /(global|international|solutions|ventures)\s+(hr|talent|recruit)/i.test(company)) {
    flags.push("Vague agency-style company name");
    riskPoints += 12;
  }

  if (phone) {
    for (const pattern of GENERIC_SCAM_PHONES) {
      if (pattern.test(phone.replace(/\s/g, ""))) {
        flags.push("Only toll-free contact number provided");
        riskPoints += 10;
        break;
      }
    }
  }

  if (jobUrl) {
    try {
      const url = new URL(jobUrl.startsWith("http") ? jobUrl : `https://${jobUrl}`);
      if (!/(linkedin|indeed|glassdoor|lever|greenhouse|workday|myworkdayjobs)/i.test(url.hostname)) {
        flags.push("Job post URL is not on a recognized job platform");
        riskPoints += 8;
      }
    } catch {
      flags.push("Invalid or malformed job post URL");
      riskPoints += 12;
    }
  } else {
    flags.push("No job post URL provided for cross-check");
    riskPoints += 5;
  }

  if (email && company) {
    const domain = email.split("@")[1] || "";
    const companyToken = company.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6);
    if (
      domain &&
      companyToken.length >= 4 &&
      !domain.includes(companyToken.slice(0, 4))
    ) {
      flags.push("Email domain does not align with stated company");
      riskPoints += 18;
    }
  }

  return {
    flags,
    riskPoints: Math.min(60, riskPoints),
  };
};
