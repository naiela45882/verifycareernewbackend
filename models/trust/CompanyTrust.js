const mongoose = require("mongoose");

const ratingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    review: { type: String, default: "", trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const companyTrustSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    website: { type: String, default: "", trim: true },
    domain: { type: String, default: "", trim: true, lowercase: true },
    description: { type: String, default: "", trim: true },
    claimStatus: {
      type: String,
      enum: ["unclaimed", "pending", "verified"],
      default: "unclaimed",
    },
    claimedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    verifiedAt: { type: Date, default: null },
    verificationMethod: {
      type: String,
      enum: ["domain_email", "dns", "manual", null],
      default: null,
    },
    migratedFromSafeCompanyId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    trustScore: { type: Number, default: 50, min: 0, max: 100 },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "flagged"],
      default: "pending",
    },
    communityRatings: [ratingSchema],
    lastReviewedAt: { type: Date },
    addedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    flagReason: { type: String, default: "" },
    trustNodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TrustNode",
      default: null,
    },
  },
  { timestamps: true }
);

companyTrustSchema.index({ name: "text", domain: "text" });
companyTrustSchema.index({ domain: 1 });
companyTrustSchema.index({ verificationStatus: 1 });

module.exports =
  mongoose.models.CompanyTrust || mongoose.model("CompanyTrust", companyTrustSchema);
