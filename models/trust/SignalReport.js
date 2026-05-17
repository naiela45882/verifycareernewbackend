const mongoose = require("mongoose");

const entityLinkSchema = new mongoose.Schema(
  {
    nodeId: { type: mongoose.Schema.Types.ObjectId, ref: "TrustNode", required: true },
    role: {
      type: String,
      enum: ["recruiter", "company", "domain", "fingerprint", "phone"],
      required: true,
    },
  },
  { _id: false }
);

const signalReportSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      enum: ["verification_scan", "manual", "offer_letter"],
      required: true,
    },
    sourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    scamReportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ScamReport",
      sparse: true,
      unique: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    anonymous: { type: Boolean, default: true },
    title: { type: String, default: "" },
    rawText: { type: String, default: "" },
    textExtract: { type: String, default: "" },
    fingerprint: { type: String, index: true },
    entities: [entityLinkSchema],
    scamReasonTags: [{ type: String }],
    riskScore: { type: Number, default: 0 },
    riskTier: { type: String, default: "safe" },
    redFlags: [{ type: String }],
  },
  { timestamps: true }
);

signalReportSchema.index({ createdAt: -1 });
signalReportSchema.index({ fingerprint: 1 });

module.exports =
  mongoose.models.SignalReport || mongoose.model("SignalReport", signalReportSchema);
