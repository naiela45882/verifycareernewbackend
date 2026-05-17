const mongoose = require("mongoose");

const discussionPostSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    authorName: { type: String, default: "Member" },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    tags: [{ type: String }],
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    commentCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

discussionPostSchema.index({ createdAt: -1 });
discussionPostSchema.index({ tags: 1 });

module.exports =
  mongoose.models.DiscussionPost ||
  mongoose.model("DiscussionPost", discussionPostSchema);
