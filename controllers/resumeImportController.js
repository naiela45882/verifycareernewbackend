const fs = require("fs");
const path = require("path");
const ResumePrimary = require("../models/ResumePrimary");
const cvParseService = require("../services/cvParseService");
const { fromCvParse, fromPlainText } = require("../services/resumeNormalizer");
const { structuredToPlainText } = require("../utils/structuredToText");
const { normalizeStructured } = require("../schemas/resumeStructured.schema");

function formatPrimary(doc) {
  if (!doc) return null;
  const structured = normalizeStructured(
    typeof doc.structured?.toObject === "function" ? doc.structured.toObject() : doc.structured
  );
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

function parseSourceForFile(mimetype) {
  if (mimetype === "application/pdf") return "pdf";
  if (
    mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimetype === "application/msword"
  ) {
    return "docx";
  }
  if (mimetype === "text/plain") return "paste";
  if (mimetype?.startsWith("image/")) return "image";
  return "cvparse";
}

async function importResume(req, res) {
  let filePath = null;

  try {
    let structured;
    let parseSource;
    let rawText = "";

    if (req.file) {
      filePath = req.file.path;
      const ext = path.extname(req.file.originalname).toLowerCase();
      const isPlainText =
        req.file.mimetype === "text/plain" || ext === ".txt";

      if (isPlainText) {
        rawText = fs.readFileSync(filePath, "utf8").trim();
        if (!rawText) {
          return res.status(400).json({
            success: false,
            message: "Text file is empty.",
          });
        }
        structured = fromPlainText(rawText);
        parseSource = "paste";
      } else {
        const cvResult = await cvParseService.parseResumeFile(
          filePath,
          req.file.originalname,
          req.file.mimetype
        );
        structured = fromCvParse(cvResult);
        parseSource = parseSourceForFile(req.file.mimetype);
        rawText = (cvResult?.metadata?.raw_text || cvResult?.data?.raw_text || "").trim();
      }
    } else {
      const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
      if (!text) {
        return res.status(400).json({
          success: false,
          message: "Upload a file (PDF, DOCX, image) or provide resume text.",
        });
      }
      structured = fromPlainText(text);
      parseSource = "paste";
      rawText = text;
    }

    const text = structuredToPlainText(structured);

    const primary = await ResumePrimary.findOneAndUpdate(
      { userId: req.user._id },
      {
        userId: req.user._id,
        text,
        structured,
        parseSource,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({
      success: true,
      structured,
      text,
      rawText: rawText || text,
      parseSource,
      primary: formatPrimary(primary),
    });
  } catch (err) {
    console.error("Resume import error:", err);
    const status = err.statusCode || 500;
    res.status(status).json({
      success: false,
      message: err.message || "Failed to import resume",
    });
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlink(filePath, () => {});
    }
  }
}

module.exports = { importResume };
