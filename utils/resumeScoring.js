const { structuredToPlainText } = require("./structuredToText");

function scoreResume(result, jobDescription = "") {
  let rawResumeText = "";
  if (result?.structured) {
    rawResumeText = structuredToPlainText(result.structured);
  } else if (typeof result?.rawText === "string") {
    rawResumeText = result.rawText;
  } else if (typeof result === "string") {
    rawResumeText = result;
  }

  const resumeText = (
    rawResumeText || JSON.stringify(result?.structured || result)
  ).toLowerCase();
  const jd = jobDescription.toLowerCase();

  const skills = [
    "python", "java", "c", "c++", "javascript", "typescript", "html", "css",
    "react", "next.js", "node", "express", "mongodb", "mysql", "sql", "firebase",
    "docker", "aws", "git", "github", "api", "tailwind", "machine learning",
    "data science", "data structures", "algorithms", "figma", "ui/ux",
    "tensorflow", "opencv", "linux",
  ];

  const matchedSkills = [];
  const missingSkills = [];

  skills.forEach((skill) => {
    const inResume = resumeText.includes(skill);
    const inJD = jd.includes(skill);
    if (inJD && inResume) matchedSkills.push(skill);
    if (inJD && !inResume) missingSkills.push(skill);
  });

  let matchScore = 0;
  if (matchedSkills.length + missingSkills.length > 0) {
    matchScore = Math.floor(
      (matchedSkills.length / (matchedSkills.length + missingSkills.length)) * 100
    );
  }

  let atsScore = 100;
  const atsBreakdown = [];
  const weaknesses = [];
  const suggestions = [];

  if (missingSkills.length > 0) {
    atsScore -= missingSkills.length * 10;
    atsBreakdown.push(
      `Your resume is missing ${missingSkills.length} important technical skills required for this role.`
    );
  }

  const checks = [
    { key: "project", penalty: 10, weak: "No dedicated projects section was detected.", sug: "Your resume does not highlight enough technical or academic projects. Adding 2–3 strong projects with clear technologies, achievements, and outcomes can significantly improve recruiter interest." },
    { key: "experience", penalty: 10, weak: "Professional experience section is missing.", sug: "No professional experience section was detected. Even internships, freelance work, volunteer work, or personal projects can strengthen your resume." },
    { key: "certification", penalty: 5, weak: "No certifications or online courses were mentioned.", sug: "Adding certifications from platforms like Coursera, AWS, Google, Microsoft, or Udemy can improve both ATS compatibility and recruiter confidence." },
    { key: "education", penalty: 5, weak: "Education section could not be detected.", sug: null },
    { key: "summary", penalty: 5, weak: "Professional summary section is missing.", sug: "Adding a professional summary at the top of your resume can help recruiters quickly understand your strengths, goals, and technical expertise.", alt: "objective" },
    { key: "github", penalty: 0, weak: "GitHub profile link not found.", sug: "Consider adding a GitHub profile link to showcase technical projects, coding activity, and practical development skills." },
    { key: "linkedin", penalty: 0, weak: "LinkedIn profile link not found.", sug: "Including an updated LinkedIn profile can improve your professional credibility and online presence." },
  ];

  checks.forEach(({ key, penalty, weak, sug, alt }) => {
    const found = resumeText.includes(key) || (alt && resumeText.includes(alt));
    if (!found) {
      if (penalty) atsScore -= penalty;
      if (weak) weaknesses.push(weak);
      if (sug) suggestions.push(sug);
    }
  });

  if (!resumeText.includes("achievement") && !resumeText.includes("award")) {
    weaknesses.push("No achievements or awards were detected.");
    suggestions.push("Consider including achievements, hackathons, awards, or academic accomplishments to strengthen your resume profile.");
  }

  if (!resumeText.includes("intern")) {
    weaknesses.push("Internship experience was not found.");
    suggestions.push("Adding internship experience, freelance work, or volunteer contributions can significantly improve resume credibility.");
  }

  if (!resumeText.includes("leader") && !resumeText.includes("coordinator")) {
    weaknesses.push("Leadership or extracurricular activities are missing.");
    suggestions.push("Leadership roles, event management, clubs, or extracurricular activities can make your resume more well-rounded and impactful.");
  }

  if (!resumeText.includes("portfolio")) {
    weaknesses.push("Portfolio link was not detected.");
    suggestions.push("Adding a personal portfolio website can help recruiters evaluate your projects, UI skills, and technical capabilities more effectively.");
  }

  const wordCount = rawResumeText ? rawResumeText.split(/\s+/).filter(Boolean).length : resumeText.split(/\s+/).length;
  if (wordCount < 80) {
    atsScore -= 10;
    weaknesses.push("Resume content appears too short and may lack detail.");
  }

  missingSkills.forEach((skill) => {
    suggestions.push(
      `Your resume currently lacks ${skill} related experience or keywords, which are important requirements for this position. Consider adding projects, certifications, or practical experience involving ${skill}.`
    );
  });

  if (atsScore < 40) {
    suggestions.push(
      "Your resume currently has a low ATS compatibility score for this role. Focus on aligning your technical stack, projects, and experience more closely with the job requirements."
    );
  }

  if (matchScore > 75) {
    suggestions.push(
      "Your resume aligns well with this position overall. Improving formatting, adding measurable achievements, and strengthening project descriptions could further increase recruiter interest."
    );
  }

  if (atsScore < 0) atsScore = 0;

  return {
    rawResumeText,
    atsScore,
    matchScore,
    matchedSkills,
    missingSkills,
    atsBreakdown,
    weaknesses,
    suggestions,
  };
}

module.exports = { scoreResume };
