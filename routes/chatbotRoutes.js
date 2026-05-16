const express = require("express");

const router = express.Router();

const analyzeOfferLetter = require("../utils/geminiAnalyzer");

const chatbotAI = require("../utils/chatbotAI");

// ======================================
// 🤖 CHATBOT ROUTE
// ======================================
router.post("/ask", async (req, res) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message required",
      });
    }

    try {
      // ======================================
      // 🤖 AI RESPONSE
      // ======================================
      const aiReply = await chatbotAI(message);

      return res.json({
        success: true,
        reply:
       aiReply ||
      "AI response generated.",
      });

    } catch (error) {
      console.log("⚠️ CHATBOT AI FAILED");

      // ======================================
      // 🧠 SMART FALLBACK
      // ======================================
      let reply =
        "Please verify job offers carefully.";

      const text = message.toLowerCase();

      if (
        text.includes("payment") ||
        text.includes("registration fee")
      ) {
        reply =
          "Warning: Legitimate companies usually do not request upfront payments.";
      }

      else if (
        text.includes("whatsapp")
      ) {
        reply =
          "Be cautious of job offers using informal communication methods like WhatsApp.";
      }

      else if (
        text.includes("resume")
      ) {
        reply =
          "Improve your resume by adding measurable achievements and relevant skills.";
      }

      return res.json({
        success: true,
        reply,
      });
    }

  } catch (error) {
    console.error("CHATBOT ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Chatbot failed",
    });
  }
});

module.exports = router;