const mongoose = require("mongoose");

const communityPostSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },

    category: {
      type: String,
      required: true,
    },

    content: {
      type: String,
      required: true,
    },

    anonymous: {
      type: Boolean,
      default: true,
    },

    helpful: {
      type: Number,
      default: 0,
    },

    severity: {
      type: String,
      default: "Medium Risk",
    },

    user: {
      type: String,
      default: "Anonymous User",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "CommunityPost",
  communityPostSchema
);