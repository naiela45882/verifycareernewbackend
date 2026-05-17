const mongoose = require("mongoose");

const trustEdgeSchema = new mongoose.Schema(
  {
    fromNodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TrustNode",
      required: true,
    },
    toNodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TrustNode",
      required: true,
    },
    relation: {
      type: String,
      enum: ["works_at", "uses_domain", "reused_text", "posted_offer", "linked"],
      required: true,
    },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: true }
);

trustEdgeSchema.index({ fromNodeId: 1, toNodeId: 1, relation: 1 }, { unique: true });
trustEdgeSchema.index({ toNodeId: 1 });

module.exports =
  mongoose.models.TrustEdge || mongoose.model("TrustEdge", trustEdgeSchema);
