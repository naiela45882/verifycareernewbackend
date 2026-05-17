const express = require("express");
const fs = require("fs");
const pdfParse = require("pdf-parse");
const auth = require("../middleware/auth");
const uploadResumePdf = require("../middleware/uploadResumePdf");
const uploadResumeFile = require("../middleware/uploadResumeFile");
const { importResume } = require("../controllers/resumeImportController");
const ResumePrimary = require("../models/ResumePrimary");
const ResumeVersion = require("../models/ResumeVersion");
const tailorResumeAI = require("../utils/resumeTailorAI");
const resumeFeedbackAI = require("../utils/resumeFeedbackAI");
const { scoreResume } = require("../utils/resumeScoring");
const { structuredToPlainText } = require("../utils/structuredToText");
const { parseTextToStructured } = require("../utils/resumeStructuredParser");
const {
  normalizeStructured,
  hasStructuredContent,
} = require("../schemas/resumeStructured.schema");

const router = express.Router();

function formatStructured(doc) {
  if (!doc?.structured) return normalizeStructured(null);
  return normalizeStructured(
    typeof doc.structured.toObject === "function"
      ? doc.structured.toObject()
      : doc.structured
  );
}

function formatPrimary(doc) {
  if (!doc) return null;
  const structured = formatStructured(doc);
  return {
    id: doc._id,
    text: doc.text,
    structured,
    selectedTemplateId: doc.selectedTemplateId || "classic",
    lastAtsScore: doc.lastAtsScore,
    lastAtsReport: doc.lastAtsReport || null,
    parseSource: doc.parseSource || "manual",
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function formatVersion(doc) {
  const structured = formatStructured(doc);
  return {
    id: doc._id,
    versionName: doc.versionName,
    text: doc.text,
    structured,
    selectedTemplateId: doc.selectedTemplateId || "classic",
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function getOrFailPrimary(userId) {
  return ResumePrimary.findOne({ userId });
}

// ——— Primary resume ———

router.get("/primary", auth, async (req, res) => {
  try {
    const primary = await ResumePrimary.findOne({ userId: req.user._id });
    res.json({ success: true, primary: formatPrimary(primary) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to fetch primary resume" });
  }
});

router.post("/primary", auth, async (req, res) => {
  try {
    const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
    if (!text) {
      return res.status(400).json({ success: false, message: "Resume text is required" });
    }

    const structured = parseTextToStructured(text);
    const primary = await ResumePrimary.findOneAndUpdate(
      { userId: req.user._id },
      {
        userId: req.user._id,
        text,
        structured,
        parseSource: "paste",
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, primary: formatPrimary(primary) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to save primary resume" });
  }
});

router.put("/primary", auth, async (req, res) => {
  try {
    const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
    if (!text) {
      return res.status(400).json({ success: false, message: "Resume text is required" });
    }

    const structured = parseTextToStructured(text);
    const primary = await ResumePrimary.findOneAndUpdate(
      { userId: req.user._id },
      { text, structured },
      { new: true }
    );

    if (!primary) {
      return res.status(404).json({
        success: false,
        message: "No primary resume found. Create one first.",
      });
    }

    res.json({ success: true, primary: formatPrimary(primary) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update primary resume" });
  }
});

router.put("/structured", auth, async (req, res) => {
  try {
    const structured = normalizeStructured(req.body.structured);
    const selectedTemplateId =
      typeof req.body.selectedTemplateId === "string" && req.body.selectedTemplateId.trim()
        ? req.body.selectedTemplateId.trim()
        : undefined;
    const parseSource =
      typeof req.body.parseSource === "string" ? req.body.parseSource : undefined;

    const text = structuredToPlainText(structured);
    const update = { structured, text };
    if (selectedTemplateId) update.selectedTemplateId = selectedTemplateId;
    if (parseSource) update.parseSource = parseSource;

    const primary = await ResumePrimary.findOneAndUpdate(
      { userId: req.user._id },
      { userId: req.user._id, ...update },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({ success: true, primary: formatPrimary(primary) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to save structured resume" });
  }
});

function handleResumeUpload(req, res, next) {
  const contentType = req.headers["content-type"] || "";
  if (!contentType.includes("multipart/form-data")) {
    return next();
  }
  uploadResumeFile.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    next();
  });
}

router.post("/import", auth, handleResumeUpload, importResume);

router.post("/parse", auth, async (req, res) => {
  try {
    const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
    if (!text) {
      return res.status(400).json({ success: false, message: "Resume text is required" });
    }

    const structured = parseTextToStructured(text);
    const plainText = structuredToPlainText(structured);

    res.json({
      success: true,
      structured,
      rawText: text,
      text: plainText,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to parse resume" });
  }
});

router.post("/parse-file", auth, uploadResumePdf.single("file"), async (req, res) => {
  let filePath = null;
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "PDF file is required" });
    }

    filePath = req.file.path;
    const buffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(buffer);
    const rawText = (pdfData.text || "").trim();

    if (!rawText) {
      return res.status(400).json({
        success: false,
        message: "Could not extract text from PDF. Try pasting your resume instead.",
      });
    }

    const structured = parseTextToStructured(rawText);
    const text = structuredToPlainText(structured);

    res.json({
      success: true,
      structured,
      rawText,
      text,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message || "Failed to parse PDF" });
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlink(filePath, () => {});
    }
  }
});

router.post("/score", auth, async (req, res) => {
  try {
    let structured = req.body.structured;
    const jobDescription =
      typeof req.body.jobDescription === "string" ? req.body.jobDescription.trim() : "";

    if (!structured) {
      const primary = await getOrFailPrimary(req.user._id);
      structured = primary?.structured;
    }

    if (!structured) {
      return res.status(400).json({ success: false, message: "No resume data to score" });
    }

    const normalized = normalizeStructured(structured);
    const result = scoreResume({ structured: normalized }, jobDescription);

    const lastAtsReport = {
      score: result.atsScore,
      mode: "rules",
      breakdown: {
        atsBreakdown: result.atsBreakdown,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        matchScore: result.matchScore,
      },
      weaknesses: result.weaknesses,
      suggestions: result.suggestions,
      updatedAt: new Date(),
    };

    await ResumePrimary.findOneAndUpdate(
      { userId: req.user._id },
      {
        lastAtsScore: result.atsScore,
        lastAtsReport,
      },
      { upsert: false }
    );

    res.json({
      success: true,
      atsScore: result.atsScore,
      matchScore: result.matchScore,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      atsBreakdown: result.atsBreakdown,
      weaknesses: result.weaknesses,
      suggestions: result.suggestions,
      lastAtsReport,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Scoring failed" });
  }
});

// ——— Versions ———

router.get("/versions", auth, async (req, res) => {
  try {
    const versions = await ResumeVersion.find({ userId: req.user._id })
      .sort({ updatedAt: -1 })
      .lean();

    res.json({
      success: true,
      versions: versions.map((v) => formatVersion(v)),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to list versions" });
  }
});

router.post("/versions", auth, async (req, res) => {
  try {
    const versionName =
      typeof req.body.versionName === "string" ? req.body.versionName.trim() : "";
    let text = typeof req.body.text === "string" ? req.body.text.trim() : "";
    let structured = req.body.structured
      ? normalizeStructured(req.body.structured)
      : null;
    const selectedTemplateId =
      typeof req.body.selectedTemplateId === "string"
        ? req.body.selectedTemplateId.trim()
        : "classic";

    if (!versionName) {
      return res.status(400).json({ success: false, message: "Version name is required" });
    }

    if (structured && hasStructuredContent(structured)) {
      text = structuredToPlainText(structured);
    } else if (text) {
      structured = parseTextToStructured(text);
    } else {
      return res.status(400).json({
        success: false,
        message: "Resume text or structured data is required",
      });
    }

    if (!text) {
      return res.status(400).json({ success: false, message: "Resume text is required" });
    }

    const version = await ResumeVersion.create({
      userId: req.user._id,
      versionName,
      text,
      structured: structured || normalizeStructured(null),
      selectedTemplateId,
    });

    res.status(201).json({ success: true, version: formatVersion(version) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to create version" });
  }
});

router.put("/versions/:id", auth, async (req, res) => {
  try {
    const version = await ResumeVersion.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!version) {
      return res.status(404).json({ success: false, message: "Version not found" });
    }

    if (typeof req.body.versionName === "string" && req.body.versionName.trim()) {
      version.versionName = req.body.versionName.trim();
    }

    if (req.body.structured) {
      version.structured = normalizeStructured(req.body.structured);
      version.text = structuredToPlainText(version.structured);
    } else if (typeof req.body.text === "string") {
      const text = req.body.text.trim();
      if (!text) {
        return res.status(400).json({ success: false, message: "Resume text cannot be empty" });
      }
      version.text = text;
      version.structured = parseTextToStructured(text);
    }

    if (typeof req.body.selectedTemplateId === "string") {
      version.selectedTemplateId = req.body.selectedTemplateId.trim();
    }

    await version.save();
    res.json({ success: true, version: formatVersion(version) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update version" });
  }
});

router.delete("/versions/:id", auth, async (req, res) => {
  try {
    const deleted = await ResumeVersion.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Version not found" });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to delete version" });
  }
});

// ——— Tailor ———

router.post("/tailor", auth, async (req, res) => {
  try {
    const jobDescription =
      typeof req.body.jobDescription === "string" ? req.body.jobDescription.trim() : "";

    if (!jobDescription) {
      return res.status(400).json({ success: false, message: "Job description is required" });
    }

    let primaryResumeText =
      typeof req.body.primaryResumeText === "string"
        ? req.body.primaryResumeText.trim()
        : "";

    if (!primaryResumeText) {
      const primary = await getOrFailPrimary(req.user._id);
      if (!primary?.text) {
        return res.status(400).json({
          success: false,
          message: "Add a primary resume before tailoring",
        });
      }
      primaryResumeText = primary.text;
    }

    const result = await tailorResumeAI(primaryResumeText, jobDescription);

    res.json({
      success: true,
      tailoredResume: result.tailoredResume,
      diffs: result.diffs,
      suggestedReplacements: result.suggestedReplacements,
      skillAlignment: result.skillAlignment,
      mode: result.mode,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Tailoring failed" });
  }
});

// ——— Feedback ———

router.post("/feedback", auth, async (req, res) => {
  try {
    let resumeText =
      typeof req.body.resumeText === "string" ? req.body.resumeText.trim() : "";

    if (!resumeText) {
      const primary = await getOrFailPrimary(req.user._id);
      if (!primary?.text) {
        return res.status(400).json({
          success: false,
          message: "Add a primary resume or provide resume text",
        });
      }
      resumeText = primary.text;
    }

    const feedback = await resumeFeedbackAI(resumeText);

    if (feedback.atsScore != null) {
      const lastAtsReport = {
        score: feedback.atsScore,
        mode: "gemini",
        breakdown: {
          strengths: feedback.strengths,
          improvements: feedback.improvements,
          missingSkills: feedback.missingSkills,
        },
        updatedAt: new Date(),
      };

      await ResumePrimary.findOneAndUpdate(
        { userId: req.user._id },
        { lastAtsScore: feedback.atsScore, lastAtsReport },
        { upsert: false }
      );
    }

    res.json({ success: true, ...feedback });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Feedback generation failed" });
  }
});

// Legacy alias for dashboard — maps to primary
router.get("/me", auth, async (req, res) => {
  try {
    const primary = await ResumePrimary.findOne({ userId: req.user._id });
    if (!primary?.text && !hasStructuredContent(formatStructured(primary))) {
      return res.json({ success: true, resume: null });
    }

    res.json({
      success: true,
      resume: {
        rawText: primary.text,
        lastAtsScore: primary.lastAtsScore,
        updatedAt: primary.updatedAt,
        hasResume: true,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to fetch resume" });
  }
});

module.exports = router;
