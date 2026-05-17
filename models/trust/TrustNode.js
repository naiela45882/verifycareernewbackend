const mongoose = require("mongoose");
const { scoreToTier } = require("../../utils/riskScoring");

const trustNodeSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["recruiter", "company", "domain", "fingerprint", "phone"],
      required: true,
    },
    canonicalKey: { type: String, required: true, trim: true },
    displayName: { type: String, default: "" },
    trustScore: { type: Number, default: 50, min: 0, max: 100 },
    riskTier: {
      type: String,
      enum: ["safe", "suspicious", "high-risk", "confirmed-scam"],
      default: "safe",
    },
    signalCounts: {
      negative: { type: Number, default: 0 },
      positive: { type: Number, default: 0 },
      neutral: { type: Number, default: 0 },
    },
    verified: {
      company: { type: Boolean, default: false },
      domain: { type: Boolean, default: false },
    },
    companyTrustId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CompanyTrust",
      default: null,
    },
    aliases: [{ type: String }],
    firstSeenAt: { type: Date, default: Date.now },
    lastSignalAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

trustNodeSchema.index({ type: 1, canonicalKey: 1 }, { unique: true });
trustNodeSchema.index({ trustScore: 1 });
trustNodeSchema.index({ lastSignalAt: -1 });

trustNodeSchema.pre("save", function setTier(next) {
  if (this.isModified("trustScore")) {
    this.riskTier = scoreToTier(100 - this.trustScore);
  }
  next();
});

module.exports =
  mongoose.models.TrustNode || mongoose.model("TrustNode", trustNodeSchema);
