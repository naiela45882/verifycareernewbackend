const mongoose = require("mongoose");

const recruiterSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true },
    authorDisplay: { type: String, default: "Member" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const scamReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    anonymous: { type: Boolean, default: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    scamType: { type: String, required: true, trim: true },
    textExtract: { type: String, default: "" },
    summary: { type: String, default: "" },
    riskScore: { type: Number, default: 0 },
    riskTier: { type: String, default: "safe" },
    redFlags: [{ type: String }],
    recruiter: recruiterSchema,
    fingerprint: { type: String },
    sourceScanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "VerificationScan",
      sparse: true,
      unique: true,
    },
    tags: [{ type: String }],
    comments: [commentSchema],
  },
  { timestamps: true }
);

scamReportSchema.index({ createdAt: -1 });
scamReportSchema.index({ scamType: 1 });
scamReportSchema.index({ fingerprint: 1 });

module.exports =
  mongoose.models.ScamReport || mongoose.model("ScamReport", scamReportSchema);
