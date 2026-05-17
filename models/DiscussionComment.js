const mongoose = require("mongoose");

const discussionCommentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DiscussionPost",
      required: true,
      index: true,
    },
    body: { type: String, required: true, trim: true },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DiscussionComment",
      default: null,
    },
    authorName: { type: String, default: "Member" },
  },
  { timestamps: true }
);

discussionCommentSchema.index({ postId: 1, createdAt: 1 });

module.exports =
  mongoose.models.DiscussionComment ||
  mongoose.model("DiscussionComment", discussionCommentSchema);
