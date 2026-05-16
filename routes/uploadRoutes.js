console.log("🔥 uploadRoutes.js LOADED");

const express = require("express");
const router = express.Router();

const uploadPdf = require("../middleware/uploadPdf");
const auth = require("../middleware/auth");
const {
  extractTextFromPDF,
  extractTextFromImage,
} = require("../utils/pdfTextExtractor");


const analyzeOfferLetter = require("../utils/geminiAnalyzer");
const detectDuplicateScam = require("../utils/duplicateScamDetector");

const History = require("../models/History");

// ======================================
// ✅ UPLOAD OFFER (TEXT OR PDF)
// ======================================
router.post(
  "/upload-offer",
  auth,
  uploadPdf.single("offerLetter"),
  async (req, res) => {
    try {
      console.log("🔥 UPLOAD ROUTE HIT");

      console.log("USER:", req.user);
      console.log("FILE:", req.file);
      console.log("BODY:", req.body);

      let extractedText = "";

      // ======================================
      // 📄 PDF UPLOAD
      // ======================================
       if (req.file) {

  if (
    req.file.mimetype ===
    "application/pdf"
  ) {

    extractedText =
      await extractTextFromPDF(
        req.file.path
      );

  } else {

    extractedText =
      await extractTextFromImage(
        req.file.path
      );
  }
}

      // ======================================
      // 📝 TEXT INPUT
      // ======================================
      else if (req.body.text && req.body.text.trim().length > 0) {
        extractedText = req.body.text;
      }

      // ======================================
      // ❌ NOTHING PROVIDED
      // ======================================
      else {
        return res.status(400).json({
          success: false,
          message: "Provide text or upload a PDF",
        });
      }

      console.log("📄 EXTRACTED TEXT:", extractedText);

      // ======================================
      // ✅ SAVE TO DB
      // ======================================
      const history = await History.create({
        user: req.user._id,

        prompt: extractedText,

        response: {
          type: "offer-letter",
          filePath: req.file ? req.file.path : null,
        },

        mode: "ai",
      });

      console.log("✅ SAVED TO DB:", history);

      return res.status(200).json({
        success: true,
        message: "Offer uploaded successfully",
        historyId: history._id,
      });

    } catch (error) {
      console.error("❌ UPLOAD ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Upload failed",
        error: error.message,
      });
    }
  }
);

// ======================================
// ✅ ANALYZE OFFER
// ======================================
router.post("/analyze-offer", auth, async (req, res) => {
  try {
    const { historyId } = req.body;

    console.log("📊 ANALYZE REQUEST:", historyId);

    // ======================================
    // ❌ NO HISTORY ID
    // ======================================
    if (!historyId) {
      return res.status(400).json({
        success: false,
        message: "historyId required",
      });
    }

    // ======================================
    // 🔍 FIND HISTORY
    // ======================================
    const history = await History.findById(historyId);

    if (!history) {
      return res.status(404).json({
        success: false,
        message: "History not found",
      });
    }

    console.log("📄 HISTORY FOUND:", history);

    // ======================================
    // ❌ EMPTY TEXT
    // ======================================
    if (!history.prompt || history.prompt.length < 10) {
      return res.status(400).json({
        success: false,
        message: "Not enough text",
      });
    }

    // ======================================
    // 🔍 DUPLICATE DETECTION
    // ======================================
    const duplicateCheck = await detectDuplicateScam(
      history.prompt,
      history._id
    );

    // ======================================
    // 🤖 TRY GEMINI AI
    // ======================================
    try {
      const aiResult = await analyzeOfferLetter(history.prompt);

      const normalized = {
  scamScore: Number(aiResult?.scamScore ?? 50),

  riskLevel: String(
    aiResult?.riskLevel ?? "Medium"
  ),

  redFlags: Array.isArray(aiResult?.redFlags)
    ? aiResult.redFlags
    : [],

  warnings: Array.isArray(aiResult?.warnings)
    ? aiResult.warnings
    : [],

  safePoints: Array.isArray(aiResult?.safePoints)
    ? aiResult.safePoints
    : [],

  summary: String(
    aiResult?.summary ?? "Analysis complete"
  ),

  recommendation: String(
    aiResult?.recommendation ?? "Proceed carefully"
  ),
};

      history.response = normalized;
      history.mode = aiResult.mode || "ai";

      await history.save();

      console.log("✅ AI ANALYSIS SAVED:", history);

      return res.json({
  success: true,
  analysis: {
    ...normalized,
    mode: history.mode,
  },
  duplicate: duplicateCheck,
});
    } catch (err) {
      console.log("⚠️ AI FAILED → USING SMART FALLBACK");

      // ======================================
      // 🧠 SMART FALLBACK ENGINE
      // ======================================
      let score = 10;

      const redFlags = [];
      const warnings = [];

      const text = history.prompt.toLowerCase();

      // ======================================
      // 🚨 PAYMENT REQUEST
      // ======================================
      if (
        text.includes("payment") ||
        text.includes("registration fee") ||
        text.includes("upi") ||
        text.includes("bank transfer")
      ) {
        score += 40;

        redFlags.push("Payment requested");
      }

      // ======================================
      // 🚨 URGENCY PRESSURE
      // ======================================
      if (
        text.includes("urgent") ||
        text.includes("limited seats") ||
        text.includes("offer valid")
      ) {
        score += 20;

        redFlags.push("Urgency pressure");
      }

      // ======================================
      // 🚨 NO INTERVIEW
      // ======================================
      if (
        text.includes("no interview") ||
        text.includes("instant joining")
      ) {
        score += 15;

        warnings.push("No interview process");
      }

      // ======================================
      // 🚨 WHATSAPP CONTACT
      // ======================================
      if (
        text.includes("whatsapp") ||
        text.includes("+91")
      ) {
        score += 15;

        redFlags.push("Unprofessional contact method");
      }

      // ======================================
      // 🚨 TOO GOOD TO BE TRUE
      // ======================================
      if (
        text.includes("work from home") &&
        text.includes("salary")
      ) {
        score += 10;

        warnings.push("Possibly unrealistic offer");
      }

      // ======================================
      // LIMIT SCORE
      // ======================================
      if (score > 100) {
        score = 100;
      }

      // ======================================
      // FINAL FALLBACK RESULT
      // ======================================
      const fallback = {
        scamScore: score,

        redFlags,

        warnings,

        summary:
          score >= 70
            ? "High scam probability detected."
            : score >= 40
            ? "Suspicious offer detected."
            : "Low scam risk detected.",
      };

      history.response = fallback;
      history.mode = "fallback";

      await history.save();

      console.log("✅ FALLBACK ANALYSIS SAVED:", history);

      return res.json({
  success: true,
  analysis: {
    ...fallback,
    mode: history.mode,
  },
  duplicate: duplicateCheck,
});
    }

  } catch (error) {
    console.error("❌ ANALYZE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Analysis failed",
      error: error.message,
    });
  }
});

// ======================================
// 📚 GET USER HISTORY
// ======================================
router.get("/history", auth, async (req, res) => {
  try {
    console.log("📚 FETCHING HISTORY FOR:", req.user._id);

    const history = await History.find({
      user: req.user._id,
    }).sort({ createdAt: -1 });

    console.log("✅ HISTORY FOUND:", history.length);

    return res.json({
      success: true,
      history,
    });

  } catch (error) {
    console.error("❌ HISTORY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch history",
      error: error.message,
    });
  }
});

module.exports = router;