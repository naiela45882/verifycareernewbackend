const mongoose = require("mongoose");

const ROADMAP_TYPES = ["skill", "task", "course", "project", "certification"];
const ROADMAP_STATUSES = ["Not Started", "In Progress", "Completed"];

const roadmapItemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    skillJourneyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SkillJourney",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ROADMAP_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ROADMAP_STATUSES,
      default: "Not Started",
    },
    skillGroup: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

roadmapItemSchema.index({ skillJourneyId: 1, type: 1, updatedAt: -1 });

module.exports = {
  RoadmapItem:
    mongoose.models.RoadmapItem ||
    mongoose.model("RoadmapItem", roadmapItemSchema),
  ROADMAP_TYPES,
  ROADMAP_STATUSES,
};
