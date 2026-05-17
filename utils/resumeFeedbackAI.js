const { GoogleGenerativeAI } = require("@google/generative-ai");
const { parseGeminiJson } = require("./geminiJson");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function resumeFeedbackAI(resumeText) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `
You are an ATS resume analyst. Analyze the resume and return ONLY valid JSON (no markdown).

Format:
{
  "atsScore": 0,
  "strengths": ["..."],
  "weaknesses": ["..."],
  "improvements": ["..."],
  "missingSkills": ["..."],
  "formattingFeedback": ["..."],
  "readabilityFeedback": ["..."]
}

atsScore must be 0-100 integer.

RESUME:
${resumeText}
`;

    const result = await model.generateContent(prompt);
    const parsed = parseGeminiJson(result.response.text());

    const atsScore = Math.min(
      100,
      Math.max(0, Math.round(Number(parsed.atsScore) || 0))
    );

    return {
      atsScore,
      strengths: parsed.strengths || [],
      weaknesses: parsed.weaknesses || [],
      improvements: parsed.improvements || [],
      missingSkills: parsed.missingSkills || [],
      formattingFeedback: parsed.formattingFeedback || [],
      readabilityFeedback: parsed.readabilityFeedback || [],
      mode: "gemini",
    };
  } catch (error) {
    console.error("resumeFeedbackAI error:", error);
    return {
      atsScore: null,
      strengths: [],
      weaknesses: ["AI feedback temporarily unavailable."],
      improvements: ["Try again in a few moments."],
      missingSkills: [],
      formattingFeedback: [],
      readabilityFeedback: [],
      mode: "fallback",
    };
  }
}

module.exports = resumeFeedbackAI;
