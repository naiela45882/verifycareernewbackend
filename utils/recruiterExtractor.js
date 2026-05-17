function firstMatch(text, regex) {
  const match = text.match(regex);
  return match ? match[0].trim() : "";
}

module.exports = function extractRecruiterFromText(text = "") {
  const email = firstMatch(
    text,
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i
  );

  const phone = firstMatch(
    text,
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{2,4})?/
  );

  let name = "";
  const dearMatch = text.match(/dear\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
  const fromMatch = text.match(/(?:from|regards|sincerely)[,:]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
  if (dearMatch) name = dearMatch[1];
  else if (fromMatch) name = fromMatch[1];

  let org = "";
  const companyPatterns = [
    /(?:at|with|from)\s+([A-Z][A-Za-z0-9&\s.,'-]{2,60})(?:\.|,|\n)/,
    /(?:company|organization)[:\s]+([A-Z][A-Za-z0-9&\s.,'-]{2,60})/i,
  ];
  for (const pattern of companyPatterns) {
    const m = text.match(pattern);
    if (m) {
      org = m[1].trim();
      break;
    }
  }

  if (!org && email) {
    const domain = email.split("@")[1] || "";
    const base = domain.split(".")[0];
    if (base && !["gmail", "yahoo", "hotmail", "outlook"].includes(base)) {
      org = base.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }

  return {
    name: name || "",
    email: email || "",
    phone: phone || "",
    org: org || "",
  };
};
