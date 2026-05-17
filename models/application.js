const mongoose = require("mongoose");

const STATUS_VALUES = ["Saved", "Applied", "Interview", "Offer", "Rejected"];

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    jobTitle: {
      type: String,
      required: true,
      trim: true,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
    },
    jobLink: {
      type: String,
      default: "",
      trim: true,
    },
    jobDescription: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: STATUS_VALUES,
      default: "Saved",
    },
    appliedDate: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: "",
    },
    resumeVersionUsed: {
      type: String,
      default: "",
      trim: true,
    },
    jobPostingText: {
      type: String,
      default: "",
    },
    autoInsights: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

applicationSchema.index({ userId: 1, updatedAt: -1 });
applicationSchema.index({ userId: 1, status: 1 });

module.exports = {
  Application:
    mongoose.models.Application ||
    mongoose.model("Application", applicationSchema),
  STATUS_VALUES,
};
