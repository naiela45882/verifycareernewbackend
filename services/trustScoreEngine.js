const TrustNode = require("../models/trust/TrustNode");
const TrustSignal = require("../models/trust/TrustSignal");
const TrustEdge = require("../models/trust/TrustEdge");
const SignalReport = require("../models/trust/SignalReport");
const VerificationScan = require("../models/VerificationScan");
const CompanyTrust = require("../models/trust/CompanyTrust");
const { scoreToTier, TIER_LABELS } = require("../utils/riskScoring");
const { resolveEntities, linkEdge } = require("./entityResolver");

const SIGNAL_WEIGHTS = {
  scam_report: -15,
  fingerprint_reuse: -20,
  disposable_email: -20,
  domain_mx_fail: -10,
  verified_company: 25,
  community_confirm: 5,
  no_negative_18mo: 10,
  domain_mx_valid: 5,
  high_risk_scan: -12,
  graph_propagation: -8,
  community_rating: 3,
};

const MAX_NEGATIVE_PER_EVENT = 40;
const PROPAGATION_DEPTH = 2;
const PROPAGATION_FACTOR = 0.3;

async function appendSignal(nodeId, type, evidenceId, evidenceType, label = "") {
  const weight = SIGNAL_WEIGHTS[type] ?? 0;
  if (!weight || !nodeId) return null;

  const signal = await TrustSignal.create({
    nodeId,
    type,
    weight,
    evidenceId,
    evidenceType,
    label,
    public: type !== "graph_propagation",
  });

  const isNegative = weight < 0;
  const isPositive = weight > 0;

  await TrustNode.findByIdAndUpdate(nodeId, {
    $inc: {
      "signalCounts.negative": isNegative ? 1 : 0,
      "signalCounts.positive": isPositive ? 1 : 0,
      "signalCounts.neutral": !isNegative && !isPositive ? 1 : 0,
    },
    $set: { lastSignalAt: new Date() },
  });

  return signal;
}

async function recomputeNodeScore(nodeId) {
  const signals = await TrustSignal.find({ nodeId }).lean();
  let score = 50;

  for (const s of signals) {
    score += s.weight;
  }

  score = Math.max(0, Math.min(100, score));
  const riskTier = scoreToTier(100 - score);

  await TrustNode.findByIdAndUpdate(nodeId, { trustScore: score, riskTier });
  return score;
}

async function propagateToNeighbors(sourceNodeId, penaltyWeight, evidenceId, depth = 0) {
  if (depth >= PROPAGATION_DEPTH) return;

  const edges = await TrustEdge.find({
    $or: [{ fromNodeId: sourceNodeId }, { toNodeId: sourceNodeId }],
  }).lean();

  const neighborIds = new Set();
  for (const e of edges) {
    if (String(e.fromNodeId) !== String(sourceNodeId)) neighborIds.add(String(e.fromNodeId));
    if (String(e.toNodeId) !== String(sourceNodeId)) neighborIds.add(String(e.toNodeId));
  }

  const propagatedWeight = Math.round(penaltyWeight * PROPAGATION_FACTOR);
  if (propagatedWeight >= 0) return;

  for (const nid of neighborIds) {
    const negativeCount = await TrustSignal.countDocuments({
      nodeId: nid,
      weight: { $lt: 0 },
      type: { $ne: "graph_propagation" },
    });
    if (negativeCount < 1 && depth > 0) continue;

    await appendSignal(
      nid,
      "graph_propagation",
      evidenceId,
      "signal_report",
      "Connected to flagged entity"
    );
    await recomputeNodeScore(nid);
    await propagateToNeighbors(nid, propagatedWeight, evidenceId, depth + 1);
  }
}

async function countFingerprintReuse(fingerprint) {
  if (!fingerprint) return 0;
  const [scans, reports] = await Promise.all([
    VerificationScan.countDocuments({ fingerprint }),
    SignalReport.countDocuments({ fingerprint }),
  ]);
  return scans + reports;
}

/**
 * Process new evidence: resolve entities, write signals, recompute scores.
 */
async function processEvidence(evidence = {}) {
  const {
    source,
    sourceId,
    userId,
    anonymous = true,
    title = "",
    rawText = "",
    textExtract = "",
    fingerprint = "",
    riskScore = 0,
    riskTier = "safe",
    redFlags = [],
    scamReasonTags = [],
    recruiter = {},
    signals = [],
  } = evidence;

  if (sourceId) {
    const existing = await SignalReport.findOne({ source, sourceId }).lean();
    if (existing) {
      const nodes = await TrustNode.find({
        _id: { $in: (existing.entities || []).map((e) => e.nodeId) },
      }).lean();
      return { signalReport: existing, nodes, resolved: { nodes } };
    }
  }

  const resolved = await resolveEntities({
    name: recruiter.name,
    email: recruiter.email,
    phone: recruiter.phone,
    company: recruiter.org,
    text: rawText || textExtract,
    fingerprint,
  });

  const entityLinks = resolved.nodes.map((n) => ({
    nodeId: n._id,
    role: n.type === "fingerprint" ? "fingerprint" : n.type,
  }));

  const signalReport = await SignalReport.create({
    source,
    sourceId,
    userId,
    anonymous,
    title,
    rawText,
    textExtract,
    fingerprint: resolved.fingerprint || fingerprint,
    entities: entityLinks,
    scamReasonTags,
    riskScore,
    riskTier,
    redFlags,
  });

  let negativeBudget = 0;

  if (riskScore >= 51) {
    for (const node of resolved.nodes) {
      if (negativeBudget >= MAX_NEGATIVE_PER_EVENT) break;
      await appendSignal(
        node._id,
        "high_risk_scan",
        signalReport._id,
        "signal_report",
        `Risk score ${riskScore}%`
      );
      negativeBudget += Math.abs(SIGNAL_WEIGHTS.high_risk_scan);
    }
  }

  if (source === "manual" || source === "verification_scan") {
    for (const node of resolved.nodes) {
      if (node.type === "recruiter" || node.type === "domain") {
        if (negativeBudget >= MAX_NEGATIVE_PER_EVENT) break;
        await appendSignal(node._id, "scam_report", signalReport._id, "signal_report");
        negativeBudget += Math.abs(SIGNAL_WEIGHTS.scam_report);
      }
    }
  }

  const reuseCount = await countFingerprintReuse(resolved.fingerprint || fingerprint);
  if (reuseCount >= 2) {
    const fpNode = resolved.nodes.find((n) => n.type === "fingerprint");
    if (fpNode) {
      await appendSignal(
        fpNode._id,
        "fingerprint_reuse",
        signalReport._id,
        "signal_report",
        `Reused ${reuseCount} times`
      );
    }
  }

  for (const s of signals) {
    const node = resolved.nodes.find((n) => n.type === s.nodeType) || resolved.nodes[0];
    if (node) {
      await appendSignal(node._id, s.type, signalReport._id, "signal_report", s.label);
    }
  }

  if (resolved.company?.claimStatus === "verified") {
    const companyNode = resolved.nodes.find((n) => n.type === "company");
    if (companyNode) {
      await appendSignal(
        companyNode._id,
        "verified_company",
        resolved.company._id,
        "company_trust"
      );
    }
  }

  for (let i = 0; i < resolved.nodes.length; i++) {
    for (let j = i + 1; j < resolved.nodes.length; j++) {
      await linkEdge(resolved.nodes[i]._id, resolved.nodes[j]._id, "linked", signalReport._id);
    }
  }

  const updatedNodes = [];
  for (const node of resolved.nodes) {
    const score = await recomputeNodeScore(node._id);
    if (score < 50) {
      await propagateToNeighbors(node._id, SIGNAL_WEIGHTS.scam_report, signalReport._id);
    }
    const updated = await TrustNode.findById(node._id).lean();
    updatedNodes.push(updated);
  }

  return {
    signalReport,
    nodes: updatedNodes,
    resolved,
  };
}

function buildSignalHeadline(s, node) {
  const isRisk = s.weight < 0;
  let headline = s.label || s.type.replace(/_/g, " ");

  if (node) {
    if (s.type === "fingerprint_reuse") {
      headline = `Offer text fingerprint reused — linked to ${node.displayName || "known pattern"}`;
    } else if (s.type === "scam_report" && node.type === "domain") {
      headline = `Email domain ${node.canonicalKey} appears in scam signal reports`;
    } else if (s.type === "verified_company") {
      headline = `${node.displayName} verified company domain`;
    } else if (isRisk) {
      headline = `Risk signal: ${node.displayName || node.canonicalKey} — ${s.label || s.type}`;
    } else {
      headline = `Trust signal: ${node.displayName || node.canonicalKey}`;
    }
  }

  return headline;
}

function formatFeedNode(node) {
  if (!node) return null;
  return {
    id: node._id,
    type: node.type,
    displayName: node.displayName,
    canonicalKey: node.canonicalKey,
    trustScore: node.trustScore,
    riskTier: node.riskTier,
  };
}

async function getSignalsFeed({ filter = "all", limit = 30 } = {}) {
  const query = { public: true };
  if (filter === "risk") query.weight = { $lt: 0 };
  if (filter === "trust") query.weight = { $gt: 0 };

  const signals = await TrustSignal.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate("nodeId", "type displayName canonicalKey trustScore riskTier")
    .lean();

  return signals.map((s) => {
    const node = s.nodeId;
    const isRisk = s.weight < 0;

    return {
      id: String(s._id),
      type: s.type,
      weight: s.weight,
      label: s.label || "",
      headline: buildSignalHeadline(s, node),
      node: formatFeedNode(node),
      evidenceId: s.evidenceId ? String(s.evidenceId) : null,
      evidenceType: s.evidenceType || null,
      createdAt: s.createdAt,
      category: isRisk ? "risk" : "trust",
    };
  });
}

async function getSignalDetail(signalId) {
  const signal = await TrustSignal.findById(signalId)
    .populate("nodeId", "type displayName canonicalKey trustScore riskTier")
    .lean();

  if (!signal) return null;

  const node = signal.nodeId;
  const isRisk = signal.weight < 0;
  const links = {
    nodeId: node?._id ? String(node._id) : null,
    scanId: null,
    scamReportId: null,
    companyId: null,
    companySlug: null,
  };

  let evidence = null;

  if (signal.evidenceType === "signal_report" && signal.evidenceId) {
    const report = await SignalReport.findById(signal.evidenceId).lean();
    if (report) {
      evidence = {
        kind: "signal_report",
        title: report.title,
        riskScore: report.riskScore,
        riskTier: report.riskTier,
        riskTierLabel: TIER_LABELS[report.riskTier] || report.riskTier,
        redFlags: report.redFlags || [],
        scamReasonTags: report.scamReasonTags || [],
        source: report.source,
        anonymous: report.anonymous,
        createdAt: report.createdAt,
      };

      if (report.source === "verification_scan" && report.sourceId) {
        links.scanId = String(report.sourceId);
      }
      if (report.scamReportId) {
        links.scamReportId = String(report.scamReportId);
      }
    }
  } else if (signal.evidenceType === "company_trust" && signal.evidenceId) {
    const company = await CompanyTrust.findById(signal.evidenceId)
      .select("name slug domain trustScore")
      .lean();
    if (company) {
      links.companyId = String(company._id);
      links.companySlug = company.slug;
      evidence = {
        kind: "company",
        name: company.name,
        domain: company.domain,
        trustScore: company.trustScore,
      };
    }
  }

  if (node?.type === "company" && node.canonicalKey && !links.companyId) {
    const company = await CompanyTrust.findOne({
      $or: [{ slug: node.canonicalKey }, { domain: node.canonicalKey }],
    })
      .select("_id slug")
      .lean();
    if (company) {
      links.companyId = String(company._id);
      links.companySlug = company.slug;
    }
  }

  return {
    id: String(signal._id),
    type: signal.type,
    weight: signal.weight,
    label: signal.label || "",
    headline: buildSignalHeadline(signal, node),
    category: isRisk ? "risk" : "trust",
    node: formatFeedNode(node),
    evidence,
    links,
    createdAt: signal.createdAt,
    updatedAt: signal.updatedAt,
  };
}

async function getNodeDetail(nodeId) {
  const node = await TrustNode.findById(nodeId).lean();
  if (!node) return null;

  const [signals, edgesFrom, edgesTo] = await Promise.all([
    TrustSignal.find({ nodeId }).sort({ createdAt: -1 }).limit(20).lean(),
    TrustEdge.find({ fromNodeId: nodeId }).populate("toNodeId", "type displayName trustScore").lean(),
    TrustEdge.find({ toNodeId: nodeId }).populate("fromNodeId", "type displayName trustScore").lean(),
  ]);

  const reportCount = await SignalReport.countDocuments({
    "entities.nodeId": nodeId,
  });

  return { node, signals, edgesFrom, edgesTo, reportCount };
}

module.exports = {
  SIGNAL_WEIGHTS,
  appendSignal,
  recomputeNodeScore,
  processEvidence,
  getSignalsFeed,
  getSignalDetail,
  getNodeDetail,
  countFingerprintReuse,
};
