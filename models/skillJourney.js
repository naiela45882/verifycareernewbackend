const mongoose = require("mongoose");

const skillJourneySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    targetRole: {
      type: String,
      required: true,
      trim: true,
    },
    motivation: {
      type: String,
      default: "",
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    expectedTimeline: {
      type: String,
      default: "6 months",
      trim: true,
    },
    existingSkills: {
      type: [String],
      default: [],
    },
    missingSkills: {
      type: [String],
      default: [],
    },
    recommendedCerts: {
      type: [String],
      default: [],
    },
    recommendedProjects: {
      type: [String],
      default: [],
    },
    seniorityEstimation: {
      type: String,
      default: "",
    },
    progressNotes: [
      {
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    weeklyStreak: {
      type: Number,
      default: 0,
    },
    lastActivityDate: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.SkillJourney ||
  mongoose.model("SkillJourney", skillJourneySchema);
