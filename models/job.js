const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    title: {
      type: String,
      required: true
    },

    company: {
      type: String,
      required: true
    },

    location: {
      type: String
    },

    salary: {
      type: String
    },

    description: {
      type: String,
      required: true
    },

    // ✅ EMAIL IS OPTIONAL — THIS FIXES YOUR ERROR
    email: {
      type: String,
      default: ""
    },

    redFlags: {
      type: [String],
      default: []
    },

    warnings: {
      type: [String],
      default: []
    },

    suggestions: {
      type: [String],
      default: []
    },

    threatScore: {
      type: Number,
      default: 0
    },

    scamProbability: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);

// 🔐 Prevent cached old schema
module.exports =
  mongoose.models.Job || mongoose.model("Job", jobSchema);
