const { normalizeStructured } = require("../schemas/resumeStructured.schema");
const { parseTextToStructured } = require("../utils/resumeStructuredParser");

function pick(obj, ...keys) {
  if (!obj || typeof obj !== "object") return "";
  for (const key of keys) {
    const val = obj[key];
    if (val != null && val !== "") return val;
  }
  return "";
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value == null || value === "") return [];
  if (typeof value === "string") {
    return value
      .split(/[,;|•\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function mapExperienceEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const title = pick(entry, "title", "job_title", "position", "role");
  const company = pick(entry, "company", "employer", "organization", "company_name");
  const location = pick(entry, "location", "city");
  const startDate = pick(entry, "start_date", "startDate", "from", "start");
  let endDate = pick(entry, "end_date", "endDate", "to", "end");
  const current =
    Boolean(entry.current) ||
    /present|current/i.test(String(endDate)) ||
    /present|current/i.test(String(entry.dates || ""));

  if (/present|current/i.test(String(endDate))) endDate = "";

  let bullets = [];
  const description = entry.description || entry.summary || entry.responsibilities;
  if (Array.isArray(description)) {
    bullets = description.map(String).filter(Boolean);
  } else if (typeof description === "string") {
    bullets = description
      .split(/\n+/)
      .map((l) => l.replace(/^[-•*]\s*/, "").trim())
      .filter(Boolean);
  } else if (Array.isArray(entry.bullets)) {
    bullets = entry.bullets.map(String).filter(Boolean);
  } else if (Array.isArray(entry.highlights)) {
    bullets = entry.highlights.map(String).filter(Boolean);
  }

  if (!title && !company && !bullets.length) return null;

  return {
    company: String(company || "").trim(),
    title: String(title || "").trim(),
    location: String(location || "").trim(),
    startDate: String(startDate || "").trim(),
    endDate: String(endDate || "").trim(),
    current,
    bullets,
  };
}

function mapEducationEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  if (typeof entry === "string") {
    return { school: entry, degree: "", field: "", startDate: "", endDate: "", details: "" };
  }

  const school = pick(entry, "school", "institution", "university", "college");
  const degree = pick(entry, "degree", "qualification", "credential");
  const field = pick(entry, "field", "major", "area_of_study", "specialization");
  const startDate = pick(entry, "start_date", "startDate", "from");
  let endDate = pick(entry, "end_date", "endDate", "to", "graduation_date", "year");
  const details = pick(entry, "details", "description", "gpa");

  if (!school && !degree && !details) return null;

  return {
    school: String(school || "").trim(),
    degree: String(degree || "").trim(),
    field: String(field || "").trim(),
    startDate: String(startDate || "").trim(),
    endDate: String(endDate || "").trim(),
    details: String(details || "").trim(),
  };
}

function mapProjectEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  if (typeof entry === "string") {
    return { name: entry, url: "", bullets: [] };
  }

  const name = pick(entry, "name", "title", "project");
  const url = pick(entry, "url", "link", "website");
  let bullets = asArray(entry.bullets || entry.highlights);
  const description = entry.description;
  if (!bullets.length && typeof description === "string") {
    bullets = description
      .split(/\n+/)
      .map((l) => l.replace(/^[-•*]\s*/, "").trim())
      .filter(Boolean);
  }

  if (!name && !bullets.length) return null;

  return {
    name: String(name || "Project").trim(),
    url: String(url || "").trim(),
    bullets,
  };
}

function mapCertificationEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  if (typeof entry === "string") {
    return { name: entry, issuer: "", date: "" };
  }
  const name = pick(entry, "name", "title", "certification");
  const issuer = pick(entry, "issuer", "organization", "authority");
  const date = pick(entry, "date", "year", "issued");
  if (!name) return null;
  return {
    name: String(name).trim(),
    issuer: String(issuer || "").trim(),
    date: String(date || "").trim(),
  };
}

function mapSkills(data) {
  const raw = data.skills ?? data.technical_skills ?? data.core_competencies;
  if (Array.isArray(raw)) {
    return { categories: [{ name: "Skills", items: raw.map(String).filter(Boolean) }] };
  }
  if (raw && typeof raw === "object") {
    if (Array.isArray(raw.categories)) {
      return {
        categories: raw.categories.map((cat) => ({
          name: String(cat.name || "Skills").trim(),
          items: asArray(cat.items || cat.skills),
        })),
      };
    }
    const items = Object.values(raw).flatMap((v) => asArray(v));
    if (items.length) return { categories: [{ name: "Skills", items }] };
  }
  if (typeof raw === "string" && raw.trim()) {
    return { categories: [{ name: "Skills", items: asArray(raw) }] };
  }
  return { categories: [{ name: "Skills", items: [] }] };
}

function mapLinks(data) {
  const links = [];
  const linkedin = pick(data, "linkedin", "linkedin_url");
  const github = pick(data, "github", "github_url");
  const website = pick(data, "website", "portfolio", "personal_website", "url");

  if (linkedin) links.push({ label: "LinkedIn", url: linkedin });
  if (github) links.push({ label: "GitHub", url: github });
  if (website) links.push({ label: "Website", url: website });

  if (Array.isArray(data.links)) {
    data.links.forEach((l) => {
      if (typeof l === "string") links.push({ label: l, url: l });
      else if (l?.url) links.push({ label: String(l.label || l.url).trim(), url: String(l.url).trim() });
    });
  }

  return links;
}

/**
 * Map CVParse `data` object into our canonical structured resume shape.
 */
function fromCvParse(cvParseData) {
  const data = cvParseData?.data ?? cvParseData ?? {};
  const experienceRaw =
    data.work_experience ?? data.experience ?? data.employment ?? data.positions ?? [];
  const educationRaw = data.education ?? data.educations ?? data.academic ?? [];
  const projectsRaw = data.projects ?? data.personal_projects ?? [];
  const certificationsRaw = data.certifications ?? data.licenses ?? data.credentials ?? [];

  const structured = {
    contact: {
      name: pick(data, "full_name", "name", "candidate_name"),
      email: pick(data, "email", "email_address"),
      phone: pick(data, "phone", "phone_number", "mobile"),
      location: pick(data, "location", "address", "city"),
      links: mapLinks(data),
    },
    summary: pick(data, "summary", "professional_summary", "profile", "objective"),
    experience: asArray(experienceRaw).map(mapExperienceEntry).filter(Boolean),
    education: asArray(educationRaw).map(mapEducationEntry).filter(Boolean),
    skills: mapSkills(data),
    projects: asArray(projectsRaw).map(mapProjectEntry).filter(Boolean),
    certifications: asArray(certificationsRaw).map(mapCertificationEntry).filter(Boolean),
  };

  return normalizeStructured(structured);
}

/**
 * Parse plain text locally and normalize.
 */
function fromPlainText(text) {
  return normalizeStructured(parseTextToStructured(text));
}

module.exports = { fromCvParse, fromPlainText };
