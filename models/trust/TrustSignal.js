const mongoose = require("mongoose");

const trustSignalSchema = new mongoose.Schema(
  {
    nodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TrustNode",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "scam_report",
        "fingerprint_reuse",
        "disposable_email",
        "domain_mx_fail",
        "verified_company",
        "community_confirm",
        "no_negative_18mo",
        "domain_mx_valid",
        "high_risk_scan",
        "graph_propagation",
        "community_rating",
      ],
      required: true,
    },
    weight: { type: Number, required: true },
    evidenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    evidenceType: {
      type: String,
      enum: ["signal_report", "verification_scan", "company_trust", null],
      default: null,
    },
    label: { type: String, default: "" },
    public: { type: Boolean, default: true },
  },
  { timestamps: true }
);

trustSignalSchema.index({ createdAt: -1 });
trustSignalSchema.index({ type: 1, createdAt: -1 });

module.exports =
  mongoose.models.TrustSignal || mongoose.model("TrustSignal", trustSignalSchema);
