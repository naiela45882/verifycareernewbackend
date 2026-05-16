const express = require("express");
const multer = require("multer");
const parseResume = require("../utils/resumeParser");
const analyzeResumeAI = require("../utils/resumeAIAnalyzer");

const router = express.Router();

const upload = multer();

router.post(
  "/parse",
  upload.single("resume"),
  async (req, res) => {
    try {

      // =========================
      // PARSE RESUME
      // =========================
      const result = await parseResume(
        req.file.buffer
      );

      const resumeText =
        JSON.stringify(result).toLowerCase();

        const rawResumeText = result.rawText || "";

      // =========================
      // JOB DESCRIPTION
      // =========================
      const jobDescription =
        req.body.jobDescription?.toLowerCase() || "";

      // =========================
      // SKILLS DATABASE
      // =========================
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

      // =========================
      // MATCHED + MISSING SKILLS
      // =========================
      const matchedSkills = [];

      const missingSkills = [];

      skills.forEach((skill) => {

        const inResume =
          resumeText.includes(skill);

        const inJD =
          jobDescription.includes(skill);

        if (inJD && inResume) {
          matchedSkills.push(skill);
        }

        if (inJD && !inResume) {
          missingSkills.push(skill);
        }

      });

      // =========================
      // MATCH SCORE
      // =========================
      let matchScore = 0;

      if (
        matchedSkills.length +
          missingSkills.length >
        0
      ) {

        matchScore = Math.floor(
          (
            matchedSkills.length /
            (
              matchedSkills.length +
              missingSkills.length
            )
          ) * 100
        );

      }

      // =========================
      // ATS SCORE
      // =========================
      let atsScore = 100;

      const atsBreakdown = [];

      // MISSING SKILLS
      if (
        missingSkills.length > 0
      ) {

        atsScore -=
          missingSkills.length * 10;

        atsBreakdown.push(
          `Your resume is missing ${missingSkills.length} important technical skills required for this role.`
        );

      }

      // =========================
      // RESUME WEAKNESSES
      // =========================
      const weaknesses = [];

      // PROJECTS
      if (
        !resumeText.includes("project")
      ) {

        atsScore -= 10;

        weaknesses.push(
          "No dedicated projects section was detected."
        );

      }

      // EXPERIENCE
      if (
        !resumeText.includes("experience")
      ) {

        atsScore -= 10;

        weaknesses.push(
          "Professional experience section is missing."
        );

      }

      // CERTIFICATIONS
      if (
        !resumeText.includes(
          "certification"
        )
      ) {

        atsScore -= 5;

        weaknesses.push(
          "No certifications or online courses were mentioned."
        );

      }

      // EDUCATION
      if (
        !resumeText.includes(
          "education"
        )
      ) {

        atsScore -= 5;

        weaknesses.push(
          "Education section could not be detected."
        );

      }

      // GITHUB
      if (
        !resumeText.includes("github")
      ) {

        weaknesses.push(
          "GitHub profile link not found."
        );

      }

      // LINKEDIN
      if (
        !resumeText.includes(
          "linkedin"
        )
      ) {

        weaknesses.push(
          "LinkedIn profile link not found."
        );

      }

      // SUMMARY
      if (
        !resumeText.includes("summary") &&
        !resumeText.includes("objective")
      ) {

        atsScore -= 5;

        weaknesses.push(
          "Professional summary section is missing."
        );

      }

      // ACHIEVEMENTS
      if (
        !resumeText.includes("achievement") &&
        !resumeText.includes("award")
      ) {

        weaknesses.push(
          "No achievements or awards were detected."
        );

      }

      // INTERNSHIP
      if (
        !resumeText.includes("intern")
      ) {

        weaknesses.push(
          "Internship experience was not found."
        );

      }

      // LEADERSHIP
      if (
        !resumeText.includes("leader") &&
        !resumeText.includes("coordinator")
      ) {

        weaknesses.push(
          "Leadership or extracurricular activities are missing."
        );

      }

      // PORTFOLIO
      if (
        !resumeText.includes("portfolio")
      ) {

        weaknesses.push(
          "Portfolio link was not detected."
        );

      }

      // LOW WORD COUNT
      if (
        resumeText.split(" ").length <
        250
      ) {

        atsScore -= 10;

        weaknesses.push(
          "Resume content appears too short and may lack detail."
        );

      }

      // LIMIT SCORE
      if (atsScore < 0) {
        atsScore = 0;
      }

      // =========================
      // PROFESSIONAL SUGGESTIONS
      // =========================
      const suggestions = [];

      // SKILL IMPROVEMENTS
      missingSkills.forEach(
        (skill) => {

          suggestions.push(
            `Your resume currently lacks ${skill} related experience or keywords, which are important requirements for this position. Consider adding projects, certifications, or practical experience involving ${skill}.`
          );

        }
      );

      // PROJECTS
      if (
        !resumeText.includes("project")
      ) {

        suggestions.push(
          "Your resume does not highlight enough technical or academic projects. Adding 2–3 strong projects with clear technologies, achievements, and outcomes can significantly improve recruiter interest."
        );

      }

      // EXPERIENCE
      if (
        !resumeText.includes(
          "experience"
        )
      ) {

        suggestions.push(
          "No professional experience section was detected. Even internships, freelance work, volunteer work, or personal projects can strengthen your resume."
        );

      }

      // CERTIFICATIONS
      if (
        !resumeText.includes(
          "certification"
        )
      ) {

        suggestions.push(
          "Adding certifications from platforms like Coursera, AWS, Google, Microsoft, or Udemy can improve both ATS compatibility and recruiter confidence."
        );

      }

      // GITHUB
      if (
        !resumeText.includes("github")
      ) {

        suggestions.push(
          "Consider adding a GitHub profile link to showcase technical projects, coding activity, and practical development skills."
        );

      }

      // LINKEDIN
      if (
        !resumeText.includes(
          "linkedin"
        )
      ) {

        suggestions.push(
          "Including an updated LinkedIn profile can improve your professional credibility and online presence."
        );

      }

      // SUMMARY SUGGESTION
      if (
        !resumeText.includes("summary") &&
        !resumeText.includes("objective")
      ) {

        suggestions.push(
          "Adding a professional summary at the top of your resume can help recruiters quickly understand your strengths, goals, and technical expertise."
        );

      }

      // ACHIEVEMENTS
      if (
        !resumeText.includes("achievement") &&
        !resumeText.includes("award")
      ) {

        suggestions.push(
          "Consider including achievements, hackathons, awards, or academic accomplishments to strengthen your resume profile."
        );

      }

      // INTERNSHIP
      if (
        !resumeText.includes("intern")
      ) {

        suggestions.push(
          "Adding internship experience, freelance work, or volunteer contributions can significantly improve resume credibility."
        );

      }

      // LEADERSHIP
      if (
        !resumeText.includes("leader") &&
        !resumeText.includes("coordinator")
      ) {

        suggestions.push(
          "Leadership roles, event management, clubs, or extracurricular activities can make your resume more well-rounded and impactful."
        );

      }

      // PORTFOLIO
      if (
        !resumeText.includes("portfolio")
      ) {

        suggestions.push(
          "Adding a personal portfolio website can help recruiters evaluate your projects, UI skills, and technical capabilities more effectively."
        );

      }

      // LOW ATS SCORE
      if (atsScore < 40) {

        suggestions.push(
          "Your resume currently has a low ATS compatibility score for this role. Focus on aligning your technical stack, projects, and experience more closely with the job requirements."
        );

      }

      // GOOD MATCH
      if (
        matchScore > 75
      ) {

        suggestions.push(
          "Your resume aligns well with this position overall. Improving formatting, adding measurable achievements, and strengthening project descriptions could further increase recruiter interest."
        );

      }
      
      const aiAnalysis = await analyzeResumeAI(
  rawResumeText,
  jobDescription
);
      // =========================
      // RESPONSE
      // =========================
      res.json({
        atsScore,
        matchScore,
        matchedSkills,
        missingSkills,
        atsBreakdown,
        weaknesses,
        suggestions,
        aiAnalysis,
      });

    } catch (err) {

      console.error(err);

      res.status(500).json({
        message:
          "Resume parsing failed",
      });

    }
  }
);

module.exports = router;