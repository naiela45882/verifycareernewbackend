const Job = require("../models/Job");
const History = require("../models/History");

const analyzeJobWithAI = require("../utils/geminiAnalyzer");
const fallbackScamDetector = require("../utils/scamDetector");
const detectDuplicateScam = require("../utils/duplicateScamDetector");
const behaviouralProfiler = require("../utils/behaviourProfiler");
const scamPatternEngine = require("../utils/scamPatternEngine");
const earlyScamWarning = require("../utils/earlyScamWarning");



// ==================================================
// 🧠 ANALYZE JOB (AI + FALLBACK + DUPLICATE DETECTION)
// POST /api/jobs/analyze
// ==================================================
exports.analyzeJob = async (req, res) => {
  console.log("🔥 ANALYZE JOB CONTROLLER HIT");
  console.log("REQ BODY:", req.body);

  try {  
    const {
      jobDescription,
      title,
      company,
      salary,
      email,
      description,
    } = req.body;

    // ===============================
    // 1️⃣ Build final description safely
    // ===============================
    let finalDescription = "";

    if (jobDescription && jobDescription.trim()) {
      finalDescription = jobDescription.trim();
    } else if (description && description.trim()) {
      finalDescription = description.trim();
    } else {
      finalDescription = [title, company, salary, email]
        .filter(Boolean)
        .join(" ")
        .trim();
    }

    if (!finalDescription) {
      return res.status(400).json({
        success: false,
        message: "Job description is required",
      });
    }

    // ===============================
    // 2️⃣ Missing Information Detection
    // ===============================
    const missingInformation = [];

    if (!/(pvt|ltd|inc|company|corp)/i.test(finalDescription)) {
      missingInformation.push("Company name not mentioned");
    }

    if (!/@/.test(finalDescription)) {
      missingInformation.push("No official contact email provided");
    }

    if (!/(₹|\$|salary|per month|ctc)/i.test(finalDescription)) {
      missingInformation.push("Salary details missing");
    }

    if (finalDescription.length < 40) {
      missingInformation.push("Job description is very brief or vague");
    }

    // ===============================
    // 3️⃣ AI + Fallback Analysis
    // ===============================
    let analysis;
    let mode = "ai";

    try {
      analysis = await analyzeJobWithAI(finalDescription);
    } catch (err) {
      console.error("AI failed, using fallback:", err.message);
      analysis = fallbackScamDetector(finalDescription);
      mode = "fallback";
    }

    // ===============================
    // 4️⃣ Confidence Score
    // ===============================
    const confidence =
      missingInformation.length === 0
        ? "high"
        : missingInformation.length <= 2
        ? "medium"
        : "low";

    analysis.confidence = confidence;
    analysis.missingInformation = missingInformation;

    // ===============================
    // 5️⃣ Duplicate Scam Detection (FIXED)
    // ===============================
    const previousHistory = await History.find({
      user: req.user.id,
    })
      .sort({ createdAt: -1 })
      .limit(20);

    const previousPrompts = previousHistory
      .map((h) => h.prompt)
      .filter(
        (p) => typeof p === "string" && p.trim() !== finalDescription
      );

    const duplicateResult = detectDuplicateScam(
      finalDescription,
      previousPrompts
    );

    analysis.duplicate = duplicateResult;
    // ===============================
// 6️⃣ Behavioural Scam Profiling
// ===============================
const behaviourProfile = behaviouralProfiler(finalDescription);

analysis.behaviourProfile = behaviourProfile;

// ===============================
// 7️⃣ Scam Pattern Intelligence
// ===============================
const patternResult = scamPatternEngine({
  text: finalDescription,
  behaviourProfile,
  duplicate: duplicateResult,
});

analysis.scamPattern = patternResult;

// ===============================
// 🔔 Early Scam Warning System
// ===============================
const earlyWarning = earlyScamWarning({
  scamScore: analysis.scamScore,
  behaviourProfile,
  duplicate: duplicateResult,
  scamPattern: patternResult,
});

analysis.earlyWarning = earlyWarning;



    // ===============================
    // 6️⃣ Save History
    // ===============================
    await History.create({
      user: req.user.id,
      prompt: finalDescription,
      response: analysis,
      mode,
    });

    // ===============================
    // 7️⃣ Final Response
    // ===============================
    return res.status(200).json({
      success: true,
      mode,
      analysis,
    });

  } catch (error) {
    console.error("Analyze job error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to analyze job",
    });
  }
};

// ==================================================
// 📄 STUB ROUTES (kept to avoid route crashes)
// ==================================================
exports.createJob = async (req, res) => {
  res.status(501).json({
    success: false,
    message: "Create job not implemented yet",
  });
};

exports.getAllJobs = async (req, res) => {
  res.status(501).json({
    success: false,
    message: "Get jobs not implemented yet",
  });
};

exports.getJobById = async (req, res) => {
  res.status(501).json({
    success: false,
    message: "Get job by ID not implemented yet",
  });
};

exports.deleteJob = async (req, res) => {
  res.status(501).json({
    success: false,
    message: "Delete job not implemented yet",
  });
};

// ==================================================
// 🕘 GET USER HISTORY
// GET /api/jobs/history
// ==================================================
exports.getHistory = async (req, res) => {
  try {
    const history = await History.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.json({
      success: true,
      history,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch history",
    });
  }
};
