const {
  normalizeStructured,
  DEFAULT_STRUCTURED,
} = require("../schemas/resumeStructured.schema");

const SECTION_HEADERS = [
  { key: "summary", patterns: [/^(professional\s+)?summary$/i, /^objective$/i, /^profile$/i] },
  { key: "experience", patterns: [/^(work\s+)?experience$/i, /^employment$/i, /^professional\s+experience$/i] },
  { key: "education", patterns: [/^education$/i, /^academic$/i] },
  { key: "skills", patterns: [/^(technical\s+)?skills$/i, /^core\s+competencies$/i] },
  { key: "projects", patterns: [/^projects$/i, /^personal\s+projects$/i] },
  { key: "certifications", patterns: [/^certifications?$/i, /^licenses?$/i] },
];

function extractEmail(text) {
  const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : "";
}

function extractPhone(text) {
  const match = text.match(/(\+?\d[\d\s().-]{8,}\d)/);
  return match ? match[0].trim() : "";
}

function extractName(lines) {
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("@")) {
      for (let j = Math.max(0, i - 3); j < i; j++) {
        const candidate = lines[j];
        if (
          candidate &&
          !candidate.includes("@") &&
          !/\d{5,}/.test(candidate) &&
          candidate.split(/\s+/).length <= 4 &&
          candidate.length > 2 &&
          candidate.length < 60
        ) {
          return candidate;
        }
      }
    }
  }
  const first = lines[0] || "";
  if (first && first.length < 60 && !first.includes("@") && !/^(summary|experience|education|skills)/i.test(first)) {
    return first;
  }
  return "";
}

function isSectionHeader(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 50) return null;
  for (const { key, patterns } of SECTION_HEADERS) {
    if (patterns.some((p) => p.test(trimmed))) return key;
  }
  return null;
}

function splitSections(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const sections = { preamble: [] };
  let current = "preamble";

  for (const line of lines) {
    const header = isSectionHeader(line);
    if (header) {
      current = header;
      if (!sections[current]) sections[current] = [];
    } else if (line) {
      if (!sections[current]) sections[current] = [];
      sections[current].push(line);
    }
  }
  return sections;
}

function parseBullets(lines) {
  return lines
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
}

function parseExperienceBlock(lines) {
  const entries = [];
  let current = null;

  const flush = () => {
    if (current && (current.title || current.company || current.bullets.length)) {
      entries.push(current);
    }
    current = null;
  };

  for (const line of lines) {
    const isBullet = /^[-•*]/.test(line);
    if (isBullet) {
      if (!current) current = { company: "", title: "", location: "", startDate: "", endDate: "", current: false, bullets: [] };
      current.bullets.push(line.replace(/^[-•*]\s*/, "").trim());
      continue;
    }

    const dateMatch = line.match(/(\w+\s+\d{4}|\d{4})\s*[-–—]\s*(\w+\s+\d{4}|\d{4}|present|current)/i);
    if (dateMatch) {
      if (!current) current = { company: "", title: "", location: "", startDate: "", endDate: "", current: false, bullets: [] };
      current.startDate = dateMatch[1];
      current.endDate = /present|current/i.test(dateMatch[2]) ? "" : dateMatch[2];
      current.current = /present|current/i.test(dateMatch[2]);
      continue;
    }

    if (line.includes(" — ") || line.includes(" | ")) {
      flush();
      const parts = line.split(/\s*[—|]\s*/);
      current = {
        title: parts[0] || "",
        company: parts[1] || "",
        location: parts[2] || "",
        startDate: "",
        endDate: "",
        current: false,
        bullets: [],
      };
    } else if (!current) {
      flush();
      current = { company: "", title: line, location: "", startDate: "", endDate: "", current: false, bullets: [] };
    } else if (!current.company && current.title) {
      current.company = line;
    } else {
      current.bullets.push(line);
    }
  }
  flush();
  return entries;
}

function parseEducationBlock(lines) {
  const entries = [];
  let chunk = [];

  const flushChunk = () => {
    if (!chunk.length) return;
    entries.push({
      school: chunk[0] || "",
      degree: chunk[1] || "",
      field: "",
      startDate: "",
      endDate: "",
      details: chunk.slice(2).join(" "),
    });
    chunk = [];
  };

  for (const line of lines) {
    if (/^\d{4}/.test(line) || /\d{4}\s*[-–]/.test(line)) {
      flushChunk();
      const dates = line.match(/(\d{4})\s*[-–]\s*(\d{4}|present)/i);
      entries.push({
        school: "",
        degree: "",
        field: "",
        startDate: dates ? dates[1] : "",
        endDate: dates && !/present/i.test(dates[2]) ? dates[2] : "",
        details: line,
      });
    } else {
      chunk.push(line);
      if (chunk.length >= 2) flushChunk();
    }
  }
  flushChunk();
  return entries.filter((e) => e.school || e.degree || e.details);
}

function parseSkillsBlock(lines) {
  const text = lines.join(" ");
  const items = text
    .split(/[,;|•]/)
    .map((s) => s.trim())
    .filter((s) => s && s.length < 60);
  return { categories: [{ name: "Skills", items }] };
}

function parseProjectsBlock(lines) {
  const projects = [];
  let current = null;

  for (const line of lines) {
    if (/^[-•*]/.test(line)) {
      if (!current) current = { name: "Project", url: "", bullets: [] };
      current.bullets.push(line.replace(/^[-•*]\s*/, "").trim());
    } else {
      if (current) projects.push(current);
      current = { name: line, url: "", bullets: [] };
    }
  }
  if (current) projects.push(current);
  return projects;
}

function parseTextToStructured(text) {
  const raw = typeof text === "string" ? text.trim() : "";
  if (!raw) return normalizeStructured(DEFAULT_STRUCTURED);

  const sections = splitSections(raw);
  const preamble = sections.preamble || [];
  const allLines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const structured = normalizeStructured({
    contact: {
      name: extractName(allLines),
      email: extractEmail(raw),
      phone: extractPhone(raw),
      location: "",
      links: [],
    },
    summary: (sections.summary || []).join("\n"),
    experience: parseExperienceBlock(sections.experience || []),
    education: parseEducationBlock(sections.education || []),
    skills: parseSkillsBlock(sections.skills || []),
    projects: parseProjectsBlock(sections.projects || []),
    certifications: (sections.certifications || []).map((line) => {
      const parts = line.split(/\s*[-–—]\s*/);
      return { name: parts[0] || line, issuer: parts[1] || "", date: parts[2] || "" };
    }),
  });

  if (!structured.contact.name && preamble[0]) {
    structured.contact.name = preamble[0];
  }

  return structured;
}

module.exports = { parseTextToStructured };
