const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
    index: true,
  },
  fileName: { type: String, default: "" },
  rawText: { type: String, default: "" },
  parsedData: { type: mongoose.Schema.Types.Mixed, default: null },
  lastAtsScore: { type: Number, default: null },
  lastMatchScore: { type: Number, default: null },
  updatedAt: { type: Date, default: Date.now },
});

module.exports =
  mongoose.models.Resume || mongoose.model("Resume", resumeSchema);
