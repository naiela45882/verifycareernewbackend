const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY
);

async function chatbotAI(message) {

  try {

    const model =
      genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
      });

    const prompt = `
You are VerifyCareers AI.

You help users with:
- job scam detection
- resume advice
- interview tips
- career guidance
- ATS optimization
- safe job searching

Keep answers:
- professional
- concise
- beginner friendly

User Question:
${message}
`;

    const result =
  await model.generateContent(prompt);

const response =
  result.response.text();

console.log(
  "✅ CHATBOT GEMINI WORKING"
);

return response;

  } catch (error) {

    console.log(
  "🔥 CHATBOT AI FULL ERROR:",
  error
);

    return null;
  }
}

module.exports = chatbotAI;