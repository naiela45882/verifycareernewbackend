const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY
);

async function analyzeResumeAI(
  resumeText,
  jobDescription
) {

  try {

    const model =
      genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
      });

    const prompt = `
You are an advanced ATS resume analyzer.

Analyze the resume against the job description.

IMPORTANT:
Return ONLY valid JSON.
Do not add markdown.
Do not add explanations.

Format:
{
  "professionalSummary": "",
  "careerLevel": "",
  "strengths": [],
  "improvements": [],
  "finalAdvice": ""
}

RESUME:
${resumeText}

JOB DESCRIPTION:
${jobDescription}
`;

    const result =
      await model.generateContent(prompt);

    const response =
      result.response.text();

    console.log(
      "✅ RAW GEMINI RESPONSE:",
      response
    );

    const cleaned = response
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    const parsed =
      JSON.parse(cleaned);

    console.log(
      "✅ RESUME GEMINI SUCCESS"
    );

    return {
      professionalSummary:
        parsed.professionalSummary ||
        "No summary generated.",

      careerLevel:
        parsed.careerLevel ||
        "Not detected",

      strengths:
        parsed.strengths || [],

      improvements:
        parsed.improvements || [],

      finalAdvice:
        parsed.finalAdvice ||
        "No advice generated.",

      mode: "gemini",
    };

  } catch (error) {

    console.log(
      "🔥 RESUME AI ERROR:",
      error
    );

    return {
      professionalSummary:
        "AI analysis temporarily unavailable.",

      careerLevel:
        "Unknown",

      strengths: [
        "Resume uploaded successfully",
      ],

      improvements: [
        "Try again in a few seconds",
      ],

      finalAdvice:
        "AI response could not be generated.",

      mode: "fallback",
    };
  }
}

module.exports = analyzeResumeAI;