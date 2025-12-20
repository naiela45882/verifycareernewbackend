const Job = require("../models/job");
const History = require("../models/History");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// ======================================================
// 1️⃣ CREATE JOB
// ======================================================
exports.createJob = async (req, res) => {
  try {
    console.log("REQ BODY 👉", req.body);

    const { title, company, location, salary, description } = req.body;

    if (!title || !company || !description) {
      return res.status(400).json({
        success: false,
        message: "Title, company, and description are required."
      });
    }

    const job = await Job.create({
      title,
      company,
      location,
      salary,
      description,
      user: req.user._id,
      email: req.user.email || ""
    });

    res.status(201).json({
      success: true,
      job
    });
  } catch (error) {
    console.error("CREATE JOB ERROR 👉", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// ======================================================
// 2️⃣ GET ALL JOBS
// ======================================================
exports.getAllJobs = async (req, res) => {
  try {
    const jobs = await Job.find().sort({ createdAt: -1 });
    res.json({ success: true, jobs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ======================================================
// 3️⃣ GET JOB BY ID
// ======================================================
exports.getJobById = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found"
      });
    }

    res.json({ success: true, job });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ======================================================
// 4️⃣ DELETE JOB
// ======================================================
exports.deleteJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found"
      });
    }

    if (job.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized"
      });
    }

    await job.deleteOne();

    res.json({
      success: true,
      message: "Job deleted successfully"
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ======================================================
// 5️⃣ ANALYZE JOB  ✅ (STRICT JSON + SAFE PARSING)
// ======================================================
exports.analyzeJob = async (req, res) => {
  try {
    const { title, company, salary, email, description } = req.body;

    if (!description) {
      return res.status(400).json({
        success: false,
        message: "Job description is required"
      });
    }

    let analysis;
    let mode = "ai";

    try {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      // ===============================
      // STEP 1️⃣ STRICT JSON PROMPT
      // ===============================
      const prompt = `
Analyze the following job offer for scam risk.

Title: ${title || "N/A"}
Company: ${company || "N/A"}
Salary: ${salary || "N/A"}
Email: ${email || "N/A"}
Description: ${description}

Return ONLY valid JSON.
DO NOT include markdown.
DO NOT include backticks.
DO NOT include explanations.

JSON format:
{
  "scamScore": number (0-100),
  "redFlags": string[],
  "warnings": string[],
  "suggestions": string[]
}
`;

      const result = await model.generateContent(prompt);

      // ===============================
      // STEP 2️⃣ SAFE JSON PARSING
      // ===============================
      const rawText = result.response.text().trim();

      try {
        analysis = JSON.parse(rawText);
      } catch (parseError) {
        analysis = {
          error: "Invalid AI JSON response",
          rawText
        };
      }

    } catch (aiError) {
      // ===============================
      // FALLBACK LOGIC
      // ===============================
      mode = "fallback";

      const text = description.toLowerCase();
      let scamScore = 0;
      let redFlags = [];
      let warnings = [];
      let suggestions = [];

      if (text.includes("fee") || text.includes("payment")) {
        redFlags.push("Upfront payment requested");
        scamScore += 40;
      }

      if (text.includes("urgent")) {
        warnings.push("Urgency language detected");
        scamScore += 15;
      }

      suggestions.push("Never pay money for a job");
      suggestions.push("Verify company on LinkedIn");

      if (scamScore > 100) scamScore = 100;

      analysis = { scamScore, redFlags, warnings, suggestions };
    }

    // ===============================
    // STEP 3️⃣ STORE REAL JSON
    // ===============================
    await History.create({
      user: req.user._id,
      prompt: description,
      response: analysis,   // ✅ OBJECT, NOT STRING
      mode
    });

    res.json({ success: true, mode, analysis });
  } catch (err) {
    console.error("Analyze job error:", err);
    res.status(500).json({
      success: false,
      message: "Job analysis failed"
    });
  }
};

// ======================================================
// 6️⃣ GET HISTORY
// ======================================================
exports.getHistory = async (req, res) => {
  try {
    const history = await History.find({ user: req.user._id })
      .sort({ createdAt: -1 });

    res.json({ success: true, history });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
