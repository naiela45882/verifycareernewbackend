const mongoose = require("mongoose");

const recruiterSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    org: { type: String, default: "" },
  },
  { _id: false }
);

const historyMatchSchema = new mongoose.Schema(
  {
    scanId: { type: mongoose.Schema.Types.ObjectId },
    type: String,
    riskScore: Number,
    riskTier: String,
    fingerprint: String,
    matchedOn: String,
    createdAt: Date,
  },
  { _id: false }
);

const verificationScanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["offer-letter", "recruiter"],
      required: true,
    },
    riskScore: { type: Number, default: 0 },
    riskTier: {
      type: String,
      enum: ["safe", "suspicious", "high-risk", "confirmed-scam"],
      default: "safe",
    },
    trustScore: { type: Number },
    text: { type: String, default: "" },
    fingerprint: { type: String, index: true },
    redFlags: [{ type: String }],
    recruiter: recruiterSchema,
    badges: [{ type: String }],
    flags: [{ type: String }],
    historyMatches: [historyMatchSchema],
    publishedAnonymously: { type: Boolean, default: false },
    publishedReportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ScamReport",
      default: null,
    },
  },
  { timestamps: true }
);

verificationScanSchema.index({ userId: 1, createdAt: -1 });

module.exports =
  mongoose.models.VerificationScan ||
  mongoose.model("VerificationScan", verificationScanSchema);
