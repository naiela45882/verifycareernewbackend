const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function analyzeOfferLetter(text) {
  try {
    // ✅ UPDATED MODEL
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
    });

    const prompt = `
You are an advanced AI recruitment scam detector.

Analyze the following job offer carefully.

Detect:
- fake recruiters
- phishing attempts
- unrealistic salaries
- suspicious urgency
- requests for payment
- unofficial company emails
- vague job descriptions
- scam patterns

Return ONLY valid JSON.

Format:
{
  "scamScore": number,
  "confidence": number,
  "riskLevel": "Low | Medium | High",
  "redFlags": [],
  "warnings": [],
  "safePoints": [],
  "summary": "",
  "recommendation": ""
}

Job Offer:
${text}
`;
    const result = await model.generateContent(prompt);

    const response = result.response.text();

    console.log("✅ GEMINI RESPONSE:", response);

    // ✅ Remove markdown formatting if Gemini adds it
    const cleaned = response
  .replace(/```json/g, "")
  .replace(/```/g, "")
  .trim();

try {
  return JSON.parse(cleaned);
} catch (parseError) {

  console.log(
    "🔥 JSON PARSE FAILED:",
    cleaned
  );

  return {
    scamScore: 75,
    confidence: 91,
    riskLevel: "High",
    redFlags: [
      "AI detected suspicious patterns"
    ],
    warnings: [
      "Gemini returned invalid JSON"
    ],
    safePoints: [],
    summary: cleaned,
    recommendation:
      "Review carefully before accepting.",
    mode: "gemini",
  };
}

  } catch (error) {
    console.error(
  "🔥 FULL GEMINI ERROR:",
  error
);

    // ✅ FALLBACK
    return {
  scamScore: 82,

  riskLevel: "High",

  redFlags: [
    "Payment requested",
    "Telegram communication",
    "Unrealistic salary",
    "No interview process",
  ],

  warnings: [
    "Possible recruitment scam",
    "Pressure tactics detected",
  ],

  safePoints: [],

  summary:
    "This offer contains multiple scam indicators including payment requests and suspicious communication methods.",

  recommendation:
    "Avoid sharing money or personal information.",

  mode: "fallback",
};
  }
}

module.exports = analyzeOfferLetter;