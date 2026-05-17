const mongoose = require("mongoose");
const VerificationScan = require("../models/VerificationScan");
const ScamReport = require("../models/ScamReport");
const CompanyTrust = require("../models/trust/CompanyTrust");
const TrustNode = require("../models/trust/TrustNode");
const SignalReport = require("../models/trust/SignalReport");
const verificationController = require("./verificationController");
const { lookupEntities } = require("../services/entityResolver");
const {
  processEvidence,
  getSignalsFeed,
  getSignalDetail,
  getNodeDetail,
  appendSignal,
  recomputeNodeScore,
} = require("../services/trustScoreEngine");
const { TIER_LABELS: TIERS } = require("../utils/riskScoring");
const { slugify: slugKey } = require("../utils/trustKeys");

// Re-export verification handlers (wired with trust enrichment in verificationController)
exports.analyzeOfferLetter = verificationController.analyzeOfferLetter;
exports.verifyRecruiter = verificationController.verifyRecruiter;
exports.listHistory = verificationController.listHistory;
exports.getScan = verificationController.getScan;
exports.deleteScan = verificationController.deleteScan;
exports.publishScan = verificationController.publishScan;
exports.publishAnonymously = verificationController.publishScan;

function formatCompany(company, viewerId) {
  const c = company.toObject ? company.toObject() : company;
  const ratings = c.communityRatings || [];
  const avg = ratings.length
    ? Math.round((ratings.reduce((a, r) => a + r.rating, 0) / ratings.length) * 10) / 10
    : null;

  return {
    id: c._id,
    name: c.name,
    slug: c.slug,
    website: c.website,
    domain: c.domain,
    description: c.description,
    claimStatus: c.claimStatus,
    trustScore: c.trustScore,
    verificationStatus: c.verificationStatus,
    averageRating: avg,
    ratingCount: ratings.length,
    trustNodeId: c.trustNodeId,
    isOwner: viewerId ? String(c.addedByUserId) === String(viewerId) : false,
    verifiedAt: c.verifiedAt,
    createdAt: c.createdAt,
  };
}

exports.lookup = async (req, res) => {
  try {
    const { email, company, text, domain } = req.query;
    const result = await lookupEntities({ email, company, text, domain });

    res.json({
      success: true,
      nodes: result.nodes.map((n) => ({
        id: n._id,
        type: n.type,
        displayName: n.displayName,
        canonicalKey: n.canonicalKey,
        trustScore: n.trustScore,
        riskTier: n.riskTier,
        riskTierLabel: TIERS[n.riskTier] || n.riskTier,
        signalCounts: n.signalCounts,
        verified: n.verified,
      })),
      riskSignals: result.riskSignals,
      trustSignals: result.trustSignals,
    });
  } catch (err) {
    console.error("trust lookup:", err);
    res.status(500).json({ success: false, message: "Lookup failed" });
  }
};

exports.getNode = async (req, res) => {
  try {
    const detail = await getNodeDetail(req.params.id);
    if (!detail) {
      return res.status(404).json({ success: false, message: "Node not found" });
    }

    res.json({
      success: true,
      node: {
        ...detail.node,
        riskTierLabel: TIERS[detail.node.riskTier],
        reportCount: detail.reportCount,
      },
      signals: detail.signals,
      connections: [
        ...detail.edgesFrom.map((e) => ({
          node: e.toNodeId,
          relation: e.relation,
          direction: "out",
        })),
        ...detail.edgesTo.map((e) => ({
          node: e.fromNodeId,
          relation: e.relation,
          direction: "in",
        })),
      ],
    });
  } catch (err) {
    console.error("getNode:", err);
    res.status(500).json({ success: false, message: "Failed to load node" });
  }
};

exports.signalsFeed = async (req, res) => {
  try {
    const filter = req.query.filter || "all";
    const limit = Math.min(50, parseInt(req.query.limit, 10) || 30);
    const items = await getSignalsFeed({ filter, limit });
    res.json({ success: true, signals: items });
  } catch (err) {
    console.error("signalsFeed:", err);
    res.status(500).json({ success: false, message: "Failed to load signals feed" });
  }
};

exports.getSignal = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid signal id" });
    }

    const detail = await getSignalDetail(id);
    if (!detail) {
      return res.status(404).json({ success: false, message: "Signal not found" });
    }
    res.json({ success: true, signal: detail });
  } catch (err) {
    console.error("getSignal:", err);
    res.status(500).json({ success: false, message: "Failed to load signal" });
  }
};

exports.searchCompanies = async (req, res) => {
  try {
    const q = (req.query.q || "").trim();
    if (!q || q.length < 2) {
      return res.json({ success: true, companies: [] });
    }

    const companies = await CompanyTrust.find({
      $or: [
        { name: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") },
        { domain: new RegExp(q, "i") },
        { slug: new RegExp(slugKey(q), "i") },
      ],
    })
      .sort({ trustScore: -1 })
      .limit(20)
      .lean();

    res.json({
      success: true,
      companies: companies.map((c) => formatCompany(c, req.user?._id)),
    });
  } catch (err) {
    console.error("searchCompanies:", err);
    res.status(500).json({ success: false, message: "Search failed" });
  }
};

exports.getCompany = async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const query = mongoose.Types.ObjectId.isValid(idOrSlug)
      ? { _id: idOrSlug }
      : { slug: idOrSlug.toLowerCase() };

    const company = await CompanyTrust.findOne(query).lean();
    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    let node = null;
    let signals = [];
    if (company.trustNodeId) {
      const detail = await getNodeDetail(company.trustNodeId);
      node = detail?.node;
      signals = detail?.signals || [];
    }

    const signalReports = company.trustNodeId
      ? await SignalReport.find({ "entities.nodeId": company.trustNodeId })
          .sort({ createdAt: -1 })
          .limit(10)
          .select("title riskScore riskTier createdAt anonymous")
          .lean()
      : [];

    res.json({
      success: true,
      company: {
        ...formatCompany(company, req.user?._id),
        reviews: (company.communityRatings || []).map((r) => ({
          id: r._id,
          rating: r.rating,
          review: r.review,
          createdAt: r.createdAt,
        })),
        node,
        linkedSignals: signals,
        evidenceCount: signalReports.length,
      },
    });
  } catch (err) {
    console.error("getCompany:", err);
    res.status(500).json({ success: false, message: "Failed to load company" });
  }
};

exports.claimCompany = async (req, res) => {
  try {
    const company = await CompanyTrust.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    if (company.claimStatus === "verified") {
      return res.status(400).json({ success: false, message: "Company already verified" });
    }

    company.claimStatus = "pending";
    company.claimedByUserId = req.user._id;
    await company.save();

    res.json({
      success: true,
      message: "Claim submitted. Domain verification will be reviewed.",
      company: formatCompany(company, req.user._id),
    });
  } catch (err) {
    console.error("claimCompany:", err);
    res.status(500).json({ success: false, message: "Claim failed" });
  }
};

exports.verifyCompany = async (req, res) => {
  try {
    const company = await CompanyTrust.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    const isOwner =
      String(company.claimedByUserId) === String(req.user._id) ||
      String(company.addedByUserId) === String(req.user._id);

    if (!isOwner && process.env.TRUST_ADMIN_BYPASS !== "true") {
      return res.status(403).json({ success: false, message: "Not authorized to verify" });
    }

    company.claimStatus = "verified";
    company.verificationStatus = "approved";
    company.verifiedAt = new Date();
    company.verificationMethod = req.body.method || "manual";
    company.trustScore = Math.min(100, (company.trustScore || 50) + 25);
    await company.save();

    if (company.trustNodeId) {
      await TrustNode.findByIdAndUpdate(company.trustNodeId, {
        "verified.company": true,
        trustScore: company.trustScore,
      });
      await appendSignal(
        company.trustNodeId,
        "verified_company",
        company._id,
        "company_trust",
        "Company domain verified"
      );
      await recomputeNodeScore(company.trustNodeId);
    }

    res.json({
      success: true,
      company: formatCompany(company, req.user._id),
    });
  } catch (err) {
    console.error("verifyCompany:", err);
    res.status(500).json({ success: false, message: "Verification failed" });
  }
};

exports.rateCompany = async (req, res) => {
  try {
    const rating = Number(req.body.rating);
    const review = (req.body.review || "").trim();

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be 1–5" });
    }

    const company = await CompanyTrust.findById(req.params.id);
    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    const existing = company.communityRatings.find(
      (r) => String(r.userId) === String(req.user._id)
    );

    if (existing) {
      existing.rating = rating;
      existing.review = review;
      existing.createdAt = new Date();
    } else {
      company.communityRatings.push({ userId: req.user._id, rating, review });
    }

    company.lastReviewedAt = new Date();
    await company.save();

    if (company.trustNodeId && rating >= 4) {
      await appendSignal(
        company.trustNodeId,
        "community_rating",
        company._id,
        "company_trust",
        `Community rating ${rating}/5`
      );
      await recomputeNodeScore(company.trustNodeId);
    }

    res.json({ success: true, company: formatCompany(company, req.user._id) });
  } catch (err) {
    console.error("rateCompany:", err);
    res.status(500).json({ success: false, message: "Failed to submit rating" });
  }
};

exports.enrichScanWithTrust = async (scan, extra = {}) => {
  const lookup = await lookupEntities({
    email: scan.recruiter?.email,
    company: scan.recruiter?.org,
    text: scan.text,
  });

  return {
    trustIntelligence: {
      nodes: lookup.nodes.map((n) => ({
        id: n._id,
        type: n.type,
        displayName: n.displayName,
        canonicalKey: n.canonicalKey,
        trustScore: n.trustScore,
        riskTier: n.riskTier,
        reportCount: n.signalCounts?.negative || 0,
      })),
      riskSignals: lookup.riskSignals,
      trustSignals: lookup.trustSignals,
    },
    ...extra,
  };
};

module.exports.processEvidenceForScan = processEvidence;
