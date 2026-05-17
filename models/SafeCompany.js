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

const safeCompanySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    website: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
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
      required: true,
    },
    flagReason: { type: String, default: "" },
  },
  { timestamps: true }
);

safeCompanySchema.index({ name: 1 });
safeCompanySchema.index({ verificationStatus: 1 });

module.exports =
  mongoose.models.SafeCompany || mongoose.model("SafeCompany", safeCompanySchema);
