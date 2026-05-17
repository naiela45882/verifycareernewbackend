const DEFAULT_STRUCTURED = {
  contact: {
    name: "",
    email: "",
    phone: "",
    location: "",
    links: [],
  },
  summary: "",
  experience: [],
  education: [],
  skills: { categories: [{ name: "Skills", items: [] }] },
  projects: [],
  certifications: [],
  customSections: [],
};

function isObject(v) {
  return v != null && typeof v === "object" && !Array.isArray(v);
}

function sanitizeString(v, max = 5000) {
  if (typeof v !== "string") return "";
  return v.trim().slice(0, max);
}

function sanitizeLink(link) {
  if (!isObject(link)) return null;
  const label = sanitizeString(link.label, 80);
  const url = sanitizeString(link.url, 500);
  if (!url) return null;
  return { label: label || url, url };
}

function sanitizeExperience(entry) {
  if (!isObject(entry)) return null;
  const bullets = Array.isArray(entry.bullets)
    ? entry.bullets.map((b) => sanitizeString(b, 1000)).filter(Boolean)
    : [];
  return {
    company: sanitizeString(entry.company, 200),
    title: sanitizeString(entry.title, 200),
    location: sanitizeString(entry.location, 120),
    startDate: sanitizeString(entry.startDate, 40),
    endDate: sanitizeString(entry.endDate, 40),
    current: Boolean(entry.current),
    bullets,
  };
}

function sanitizeEducation(entry) {
  if (!isObject(entry)) return null;
  return {
    school: sanitizeString(entry.school, 200),
    degree: sanitizeString(entry.degree, 200),
    field: sanitizeString(entry.field, 200),
    startDate: sanitizeString(entry.startDate, 40),
    endDate: sanitizeString(entry.endDate, 40),
    details: sanitizeString(entry.details, 1000),
  };
}

function sanitizeProject(entry) {
  if (!isObject(entry)) return null;
  const bullets = Array.isArray(entry.bullets)
    ? entry.bullets.map((b) => sanitizeString(b, 1000)).filter(Boolean)
    : [];
  return {
    name: sanitizeString(entry.name, 200),
    url: sanitizeString(entry.url, 500),
    bullets,
  };
}

function sanitizeCertification(entry) {
  if (!isObject(entry)) return null;
  return {
    name: sanitizeString(entry.name, 200),
    issuer: sanitizeString(entry.issuer, 200),
    date: sanitizeString(entry.date, 40),
  };
}

function newCustomSectionId() {
  return `cs_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function sanitizeCustomSection(entry) {
  if (!isObject(entry)) return null;
  const bullets = Array.isArray(entry.bullets)
    ? entry.bullets.map((b) => sanitizeString(b, 1000)).filter(Boolean)
    : [];
  const title = sanitizeString(entry.title, 120);
  if (!title && !bullets.length) return null;
  return {
    id: sanitizeString(entry.id, 80) || newCustomSectionId(),
    title,
    bullets,
  };
}

function sanitizeSkills(skills) {
  if (Array.isArray(skills)) {
    const items = skills.map((s) => sanitizeString(s, 80)).filter(Boolean);
    return { categories: [{ name: "Skills", items }] };
  }
  if (!isObject(skills)) {
    return { ...DEFAULT_STRUCTURED.skills };
  }
  const categories = Array.isArray(skills.categories)
    ? skills.categories
        .map((cat) => {
          if (!isObject(cat)) return null;
          const items = Array.isArray(cat.items)
            ? cat.items.map((s) => sanitizeString(s, 80)).filter(Boolean)
            : [];
          if (!items.length) return null;
          return {
            name: sanitizeString(cat.name, 80) || "Skills",
            items,
          };
        })
        .filter(Boolean)
    : [];
  if (!categories.length) {
    return { categories: [{ name: "Skills", items: [] }] };
  }
  return { categories };
}

function normalizeStructured(input) {
  const base = JSON.parse(JSON.stringify(DEFAULT_STRUCTURED));
  if (!isObject(input)) return base;

  const contact = isObject(input.contact) ? input.contact : {};
  base.contact = {
    name: sanitizeString(contact.name, 120),
    email: sanitizeString(contact.email, 200),
    phone: sanitizeString(contact.phone, 40),
    location: sanitizeString(contact.location, 120),
    links: Array.isArray(contact.links)
      ? contact.links.map(sanitizeLink).filter(Boolean)
      : [],
  };

  base.summary = sanitizeString(input.summary, 3000);

  base.experience = Array.isArray(input.experience)
    ? input.experience.map(sanitizeExperience).filter(Boolean)
    : [];

  base.education = Array.isArray(input.education)
    ? input.education.map(sanitizeEducation).filter(Boolean)
    : [];

  base.skills = sanitizeSkills(input.skills);

  base.projects = Array.isArray(input.projects)
    ? input.projects.map(sanitizeProject).filter(Boolean)
    : [];

  base.certifications = Array.isArray(input.certifications)
    ? input.certifications.map(sanitizeCertification).filter(Boolean)
    : [];

  base.customSections = Array.isArray(input.customSections)
    ? input.customSections.map(sanitizeCustomSection).filter(Boolean)
    : [];

  return base;
}

function hasStructuredContent(structured) {
  if (!structured) return false;
  const c = structured.contact || {};
  if (c.name || c.email || c.phone || c.location) return true;
  if (structured.summary) return true;
  if (structured.experience?.length) return true;
  if (structured.education?.length) return true;
  const items = structured.skills?.categories?.flatMap((cat) => cat.items || []) || [];
  if (items.length) return true;
  if (structured.projects?.length) return true;
  if (structured.certifications?.length) return true;
  if (structured.customSections?.some((s) => s.title || s.bullets?.length)) return true;
  return false;
}

module.exports = {
  DEFAULT_STRUCTURED,
  normalizeStructured,
  hasStructuredContent,
};
