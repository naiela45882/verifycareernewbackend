const pdf = require("pdf-parse");

console.log("🔥 NEW RESUME PARSER LOADED");

// Email extraction
const extractEmail = (text) => {
  const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : null;
};

//phone number extraction
const extractPhone = (text) => {
  const match = text.match(/\b\d{10,11}\b/);
  return match ? match[0] : null;
};

// Name extraction
const extractName = (text) => {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("@")) {

      // check next 5 lines after email
      for (let j = i + 1; j <= i + 5 && j < lines.length; j++) {

        const candidate = lines[j];

        if (
          candidate &&
          !candidate.includes("@") &&
          !/\d/.test(candidate) &&
          candidate.split(" ").length <= 3 &&
          candidate.length > 3
        ) {
          return candidate;
        }
      }
    }
  }

  return null;
};

// Skills extraction
const extractSkills = (text) => {
  const skills = [
  "python",
  "java",
  "c",
  "c++",
  "javascript",
  "typescript",
  "html",
  "css",
  "react",
  "next.js",
  "node",
  "express",
  "mongodb",
  "mysql",
  "sql",
  "firebase",
  "docker",
  "aws",
  "git",
  "github",
  "api",
  "tailwind",
  "machine learning",
  "data science",
  "data structures",
  "algorithms",
  "figma",
  "ui/ux",
  "tensorflow",
  "opencv",
  "linux",
];

  const lower = text.toLowerCase();

  return skills.filter(skill => lower.includes(skill));
};

const parseResume = async (buffer) => {
  const data = await pdf(buffer);
  const text = data.text;

  const name = extractName(text);
  const email = extractEmail(text);
  const phone = extractPhone(text);
  const skills = extractSkills(text);

  return {
    name,
    email,
    phone,
    skills,
    rawText: text
  };
};

module.exports = parseResume;