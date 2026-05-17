const { GoogleGenerativeAI } = require("@google/generative-ai");
const { parseGeminiJson } = require("./geminiJson");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function tailorResumeAI(primaryResumeText, jobDescription) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `
You are an expert resume writer and ATS specialist.

Tailor the resume to the job description. Return ONLY valid JSON (no markdown).

Format:
{
  "tailoredResume": "full improved resume text",
  "diffs": [
    { "type": "added|removed|changed", "summary": "short description of change" }
  ],
  "suggestedReplacements": [
    { "original": "phrase from resume", "suggested": "better phrase", "reason": "why" }
  ],
  "skillAlignment": {
    "matched": ["skill1"],
    "missing": ["skill2"],
    "score": 0
  }
}

RESUME:
${primaryResumeText}

JOB DESCRIPTION:
${jobDescription}
`;

    const result = await model.generateContent(prompt);
    const parsed = parseGeminiJson(result.response.text());

    return {
      tailoredResume: parsed.tailoredResume || primaryResumeText,
      diffs: Array.isArray(parsed.diffs) ? parsed.diffs : [],
      suggestedReplacements: Array.isArray(parsed.suggestedReplacements)
        ? parsed.suggestedReplacements
        : [],
      skillAlignment: parsed.skillAlignment || {
        matched: [],
        missing: [],
        score: 0,
      },
      mode: "gemini",
    };
  } catch (error) {
    console.error("resumeTailorAI error:", error);
    return {
      tailoredResume: primaryResumeText,
      diffs: [],
      suggestedReplacements: [],
      skillAlignment: { matched: [], missing: [], score: 0 },
      mode: "fallback",
      message: "AI tailoring temporarily unavailable.",
    };
  }
}

module.exports = tailorResumeAI;
