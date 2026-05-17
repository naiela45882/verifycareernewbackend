/**
 * Placeholder for future LLM-based skill extraction from resume text.
 */
function extractSkillsFromResume(targetRole, resumeText = "") {
  const hasResume = Boolean(resumeText?.trim());
  const role = targetRole || "your target role";

  const roleSkills = {
    "Full-Stack Developer": {
      existing: ["JavaScript", "HTML/CSS", "Git", "REST APIs"],
      missing: ["TypeScript", "System design", "Cloud deployment", "Testing strategy"],
      certs: ["AWS Cloud Practitioner", "Meta Front-End Developer"],
      projects: ["Full-stack SaaS MVP", "Real-time dashboard with WebSockets"],
      seniority: "Mid-level (with growth path to Senior)",
    },
    "Data Analyst": {
      existing: ["Excel", "SQL basics", "Data visualization"],
      missing: ["Python (pandas)", "Statistics", "A/B testing", "dbt or ETL"],
      certs: ["Google Data Analytics", "Tableau Desktop Specialist"],
      projects: ["KPI dashboard from public datasets", "Cohort retention analysis"],
      seniority: "Junior to Mid-level",
    },
    "Product Manager": {
      existing: ["Stakeholder communication", "Roadmapping", "User research basics"],
      missing: ["Metrics definition", "PRD writing at scale", "Go-to-market planning"],
      certs: ["Pragmatic Institute PMC", "Product School fundamentals"],
      projects: ["0→1 feature launch case study", "Prioritization framework doc"],
      seniority: "Associate to Mid PM",
    },
  };

  const preset = roleSkills[role] || {
    existing: hasResume
      ? ["Communication", "Problem solving", "Collaboration"]
      : ["Upload your resume to refine this list"],
    missing: ["Role-specific technical depth", "Portfolio evidence", "Industry tools"],
    certs: [`${role} fundamentals certificate`],
    projects: [`Capstone project aligned to ${role}`],
    seniority: hasResume ? "Developing — resume on file" : "Not assessed — add resume",
  };

  return {
    existingSkills: preset.existing,
    missingSkills: preset.missing,
    recommendedCerts: preset.certs,
    recommendedProjects: preset.projects,
    seniorityEstimation: preset.seniority,
  };
}

function generateDefaultRoadmap(targetRole, analysis) {
  const skills = analysis.missingSkills.slice(0, 3);
  const items = [];

  skills.forEach((skill) => {
    items.push({
      type: "skill",
      skillGroup: skill,
      title: `Master ${skill}`,
      description: `Build proficiency in ${skill} for ${targetRole}.`,
      status: "Not Started",
    });
    items.push({
      type: "task",
      skillGroup: skill,
      title: `Study plan: ${skill}`,
      description: `Weekly practice and notes for ${skill}.`,
      status: "Not Started",
    });
    items.push({
      type: "course",
      skillGroup: skill,
      title: `Course — ${skill}`,
      description: `Complete a structured course covering ${skill}.`,
      status: "Not Started",
    });
  });

  analysis.recommendedProjects.forEach((project) => {
    items.push({
      type: "project",
      skillGroup: "Portfolio",
      title: project,
      description: `Ship a portfolio project: ${project}.`,
      status: "Not Started",
    });
  });

  analysis.recommendedCerts.forEach((cert) => {
    items.push({
      type: "certification",
      skillGroup: "Credentials",
      title: cert,
      description: `Prepare and pass: ${cert}.`,
      status: "Not Started",
    });
  });

  return items;
}

module.exports = { extractSkillsFromResume, generateDefaultRoadmap };
