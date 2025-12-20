const mongoose = require("mongoose");

const historySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    prompt: {
      type: String,
      required: true
    },
    response: {
      type: mongoose.Schema.Types.Mixed, // ✅ allows JSON object
      required: true
    },
    mode: {
      type: String,
      enum: ["ai", "fallback"],
      default: "ai"
    }
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.History || mongoose.model("History", historySchema);
