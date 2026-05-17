const mongoose = require("mongoose");
const ScamReport = require("../models/ScamReport");
const DiscussionPost = require("../models/DiscussionPost");
const DiscussionComment = require("../models/DiscussionComment");
const SafeCompany = require("../models/SafeCompany");
const CompanyTrust = require("../models/trust/CompanyTrust");
const TrustNode = require("../models/trust/TrustNode");
const analyzeScamContent = require("../utils/analyzeScamContent");
const { processEvidence } = require("../services/trustScoreEngine");
const { lookupEntities } = require("../services/entityResolver");
const { TIER_LABELS } = require("../utils/riskScoring");

const SCAM_TYPES = [
  "Fake Recruiter",
  "Advance Fee",
  "Job Application Scam",
  "HR Impersonation",
  "Fake Offer Letter",
  "Work From Home Scam",
  "Other",
];

const DISCUSSION_TAGS = [
  "Career",
  "Job Search",
  "Resume",
  "Offer Letter",
  "Fraud Alert",
];

function authorLabel(user, anonymous) {
  if (anonymous) return "Anonymous";
  return user?.name || "Member";
}

function buildSummary(description, redFlags) {
  const base = description.slice(0, 160);
  if (redFlags?.length) {
    return `${base}${description.length > 160 ? "…" : ""} Key flags: ${redFlags.slice(0, 2).join("; ")}.`;
  }
  return base.length > 180 ? `${base.slice(0, 177)}…` : base;
}

function resolveAuthorDisplay(doc) {
  if (doc.anonymous) return "Anonymous";
  const populatedName =
    doc.userId && typeof doc.userId === "object" ? doc.userId.name : null;
  return populatedName || doc.authorDisplay || "Member";
}

function formatScamReport(doc, viewerId) {
  const r = doc.toObject ? doc.toObject() : doc;
  return {
    id: r._id ? String(r._id) : r.id ? String(r.id) : null,
    title: r.title,
    description: r.description,
    summary: r.summary,
    scamType: r.scamType,
    tags: r.tags || [r.scamType],
    anonymous: r.anonymous,
    authorDisplay: resolveAuthorDisplay(r),
    riskScore: r.riskScore,
    riskTier: r.riskTier,
    riskTierLabel: TIER_LABELS[r.riskTier] || r.riskTier,
    redFlags: r.redFlags || [],
    recruiter: r.recruiter || {},
    fingerprint: r.fingerprint,
    textExtract: r.textExtract,
    commentCount: r.comments?.length || 0,
    isOwner: viewerId ? String(r.userId) === String(viewerId) : false,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

async function findSimilarReports(report) {
  if (!report?.fingerprint) return [];

  const matches = await ScamReport.find({
    _id: { $ne: report._id || report.id },
    $or: [{ fingerprint: report.fingerprint }, { scamType: report.scamType }],
  })
    .sort({ riskScore: -1, createdAt: -1 })
    .limit(5)
    .lean();

  return matches.map((m) => ({
    id: String(m._id),
    title: m.title,
    riskScore: m.riskScore,
    scamType: m.scamType,
    createdAt: m.createdAt,
  }));
}

// ——— Scam Reports ———

exports.createScamReport = async (req, res) => {
  try {
    const title = (req.body.title || "").trim();
    const description = (req.body.description || "").trim();
    const scamType = (req.body.scamType || "Other").trim();
    const textExtract = (req.body.textExtract || "").trim();
    const anonymous = Boolean(req.body.anonymous);

    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: "Title and description are required",
      });
    }

    if (!SCAM_TYPES.includes(scamType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid scam type. Choose: ${SCAM_TYPES.join(", ")}`,
      });
    }

    const analysisText = [title, description, textExtract].filter(Boolean).join("\n\n");
    const analysis = await analyzeScamContent(analysisText);

    const report = await ScamReport.create({
      userId: req.user._id,
      anonymous,
      title,
      description,
      scamType,
      textExtract,
      summary: buildSummary(description, analysis.redFlags),
      riskScore: analysis.riskScore,
      riskTier: analysis.riskTier,
      redFlags: analysis.redFlags,
      recruiter: analysis.recruiter,
      fingerprint: analysis.fingerprint,
      tags: [scamType],
      comments: [],
    });

    const trustResult = await processEvidence({
      source: "manual",
      sourceId: null,
      userId: req.user._id,
      anonymous,
      title,
      rawText: description,
      textExtract,
      fingerprint: analysis.fingerprint,
      riskScore: analysis.riskScore,
      riskTier: analysis.riskTier,
      redFlags: analysis.redFlags,
      scamReasonTags: [scamType],
      recruiter: analysis.recruiter,
    });

    if (trustResult.signalReport) {
      trustResult.signalReport.scamReportId = report._id;
      await trustResult.signalReport.save();
    }

    res.status(201).json({
      success: true,
      report: formatScamReport(report, req.user._id),
      trustIntelligence: {
        nodes: trustResult.nodes,
      },
    });
  } catch (err) {
    console.error("createScamReport:", err);
    res.status(500).json({ success: false, message: "Failed to create scam report" });
  }
};

exports.listScamReports = async (req, res) => {
  try {
    const reports = await ScamReport.find()
      .populate("userId", "name")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const viewerId = req.user?._id;
    res.json({
      success: true,
      reports: reports.map((r) => formatScamReport(r, viewerId)),
    });
  } catch (err) {
    console.error("listScamReports:", err);
    res.status(500).json({ success: false, message: "Failed to load scam reports" });
  }
};

exports.getScamReport = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid report id" });
    }

    const report = await ScamReport.findById(id).populate("userId", "name").lean();
    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found" });
    }

    const similar = await findSimilarReports(report);
    const viewerId = req.user?._id;

    const lookup = await lookupEntities({
      email: report.recruiter?.email,
      text: [report.description, report.textExtract].filter(Boolean).join("\n"),
      fingerprint: report.fingerprint,
    });

    res.json({
      success: true,
      report: {
        ...formatScamReport(report, viewerId),
        comments: (report.comments || []).map((c) => ({
          id: c._id,
          body: c.body,
          authorDisplay: c.authorDisplay,
          createdAt: c.createdAt,
          isOwner: viewerId ? String(c.userId) === String(viewerId) : false,
        })),
        similarReports: similar,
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
      },
    });
  } catch (err) {
    console.error("getScamReport:", err);
    res.status(500).json({ success: false, message: "Failed to load report" });
  }
};

exports.commentScamReport = async (req, res) => {
  try {
    const body = (req.body.body || "").trim();
    if (!body) {
      return res.status(400).json({ success: false, message: "Comment cannot be empty" });
    }

    const report = await ScamReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found" });
    }

    report.comments.push({
      userId: req.user._id,
      body,
      authorDisplay: req.user.name || "Member",
    });
    await report.save();

    const added = report.comments[report.comments.length - 1];
    res.status(201).json({
      success: true,
      comment: {
        id: added._id,
        body: added.body,
        authorDisplay: added.authorDisplay,
        createdAt: added.createdAt,
        isOwner: true,
      },
    });
  } catch (err) {
    console.error("commentScamReport:", err);
    res.status(500).json({ success: false, message: "Failed to add comment" });
  }
};

exports.deleteScamReport = async (req, res) => {
  try {
    const result = await ScamReport.deleteOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!result.deletedCount) {
      return res.status(404).json({ success: false, message: "Report not found or not yours" });
    }
    res.json({ success: true, message: "Report deleted" });
  } catch (err) {
    console.error("deleteScamReport:", err);
    res.status(500).json({ success: false, message: "Failed to delete report" });
  }
};

// ——— Discussions ———

function formatDiscussion(post, viewerId, commentCount) {
  const p = post.toObject ? post.toObject() : post;
  const liked = viewerId
    ? (p.likes || []).some((id) => String(id) === String(viewerId))
    : false;
  return {
    id: p._id,
    title: p.title,
    body: p.body,
    tags: p.tags || [],
    authorName: p.authorName,
    likeCount: p.likes?.length || 0,
    commentCount: commentCount ?? p.commentCount ?? 0,
    liked,
    isOwner: viewerId ? String(p.userId) === String(viewerId) : false,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

exports.createDiscussion = async (req, res) => {
  try {
    const title = (req.body.title || "").trim();
    const body = (req.body.body || "").trim();
    const tags = Array.isArray(req.body.tags)
      ? req.body.tags.filter((t) => DISCUSSION_TAGS.includes(t))
      : [];

    if (!title || !body) {
      return res.status(400).json({
        success: false,
        message: "Title and body are required",
      });
    }

    const post = await DiscussionPost.create({
      userId: req.user._id,
      authorName: req.user.name || "Member",
      title,
      body,
      tags,
      likes: [],
      commentCount: 0,
    });

    res.status(201).json({
      success: true,
      post: formatDiscussion(post, req.user._id, 0),
    });
  } catch (err) {
    console.error("createDiscussion:", err);
    res.status(500).json({ success: false, message: "Failed to create discussion" });
  }
};

exports.listDiscussions = async (req, res) => {
  try {
    const sort = req.query.sort || "recent";
    const tag = req.query.tag;

    const query = tag ? { tags: tag } : {};
    let posts = await DiscussionPost.find(query).lean();

    const counts = await DiscussionComment.aggregate([
      { $match: { postId: { $in: posts.map((p) => p._id) } } },
      { $group: { _id: "$postId", count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));

    posts = posts.map((p) => ({
      ...formatDiscussion(p, req.user?._id, countMap[String(p._id)] || 0),
      _hot: (p.likes?.length || 0) + (countMap[String(p._id)] || 0),
    }));

    if (sort === "hot") {
      posts.sort((a, b) => b._hot - a._hot);
    } else if (sort === "comments") {
      posts.sort((a, b) => b.commentCount - a.commentCount);
    } else {
      posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json({
      success: true,
      posts: posts.map(({ _hot, ...rest }) => rest),
      tags: DISCUSSION_TAGS,
    });
  } catch (err) {
    console.error("listDiscussions:", err);
    res.status(500).json({ success: false, message: "Failed to load discussions" });
  }
};

exports.getDiscussion = async (req, res) => {
  try {
    const post = await DiscussionPost.findById(req.params.id).lean();
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    const comments = await DiscussionComment.find({ postId: post._id })
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      success: true,
      post: formatDiscussion(post, req.user?._id, comments.length),
      comments: comments.map((c) => ({
        id: c._id,
        body: c.body,
        parentId: c.parentId,
        authorName: c.authorName,
        createdAt: c.createdAt,
        isOwner: req.user ? String(c.userId) === String(req.user._id) : false,
      })),
    });
  } catch (err) {
    console.error("getDiscussion:", err);
    res.status(500).json({ success: false, message: "Failed to load discussion" });
  }
};

exports.commentDiscussion = async (req, res) => {
  try {
    const body = (req.body.body || "").trim();
    const parentId = req.body.parentId || null;

    if (!body) {
      return res.status(400).json({ success: false, message: "Comment cannot be empty" });
    }

    const post = await DiscussionPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    const comment = await DiscussionComment.create({
      userId: req.user._id,
      postId: post._id,
      body,
      parentId: parentId || null,
      authorName: req.user.name || "Member",
    });

    post.commentCount = await DiscussionComment.countDocuments({ postId: post._id });
    await post.save();

    res.status(201).json({
      success: true,
      comment: {
        id: comment._id,
        body: comment.body,
        parentId: comment.parentId,
        authorName: comment.authorName,
        createdAt: comment.createdAt,
        isOwner: true,
      },
    });
  } catch (err) {
    console.error("commentDiscussion:", err);
    res.status(500).json({ success: false, message: "Failed to add comment" });
  }
};

exports.likeDiscussion = async (req, res) => {
  try {
    const post = await DiscussionPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found" });
    }

    const uid = req.user._id;
    const idx = post.likes.findIndex((id) => String(id) === String(uid));
    if (idx >= 0) {
      post.likes.splice(idx, 1);
    } else {
      post.likes.push(uid);
    }
    await post.save();

    res.json({
      success: true,
      likeCount: post.likes.length,
      liked: post.likes.some((id) => String(id) === String(uid)),
    });
  } catch (err) {
    console.error("likeDiscussion:", err);
    res.status(500).json({ success: false, message: "Failed to update like" });
  }
};

// ——— Safe Companies ———

function averageRating(ratings = []) {
  if (!ratings.length) return null;
  const sum = ratings.reduce((a, r) => a + r.rating, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

function formatCompany(company, viewerId) {
  const c = company.toObject ? company.toObject() : company;
  const avg = averageRating(c.communityRatings);
  const userRating = viewerId
    ? c.communityRatings?.find((r) => String(r.userId) === String(viewerId))
    : null;

  return {
    id: c._id,
    name: c.name,
    website: c.website,
    description: c.description,
    verificationStatus: c.verificationStatus,
    averageRating: avg,
    ratingCount: c.communityRatings?.length || 0,
    lastReviewedAt: c.lastReviewedAt || c.updatedAt,
    userRating: userRating?.rating ?? null,
    isOwner: viewerId ? String(c.addedByUserId) === String(viewerId) : false,
    flagReason: c.flagReason,
    createdAt: c.createdAt,
  };
}

exports.createSafeCompany = async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    const website = (req.body.website || "").trim();
    const description = (req.body.description || "").trim();

    if (!name) {
      return res.status(400).json({ success: false, message: "Company name is required" });
    }

    const { upsertCompany } = require("../services/entityResolver");
    const domain = website
      ? (() => {
          try {
            const url = website.startsWith("http") ? website : `https://${website}`;
            return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
          } catch {
            return "";
          }
        })()
      : "";

    const { slugify } = require("../utils/trustKeys");
    const slug = `${slugify(name)}-${Date.now().toString(36).slice(-4)}`;

    const company = await CompanyTrust.create({
      name,
      slug,
      website,
      domain,
      description,
      verificationStatus: "pending",
      claimStatus: "unclaimed",
      communityRatings: [],
      addedByUserId: req.user._id,
      trustScore: 50,
    });

    const { node } = await upsertCompany(name, domain, website);
    if (node) {
      company.trustNodeId = node._id;
      await company.save();
    }

    res.status(201).json({
      success: true,
      company: formatCompanyTrust(company, req.user._id),
    });
  } catch (err) {
    console.error("createSafeCompany:", err);
    res.status(500).json({ success: false, message: "Failed to submit company" });
  }
};

function formatCompanyTrust(c, viewerId) {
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
    verificationStatus: c.verificationStatus,
    claimStatus: c.claimStatus,
    trustScore: c.trustScore,
    averageRating: avg,
    ratingCount: ratings.length,
    lastReviewedAt: c.lastReviewedAt || c.updatedAt,
    userRating: viewerId
      ? ratings.find((r) => String(r.userId) === String(viewerId))?.rating ?? null
      : null,
    isOwner: viewerId ? String(c.addedByUserId) === String(viewerId) : false,
    flagReason: c.flagReason,
    createdAt: c.createdAt,
  };
}

exports.listSafeCompanies = async (req, res) => {
  try {
    const status = req.query.status || "approved";
    const query =
      status === "all"
        ? {}
        : { verificationStatus: status === "pending" ? "pending" : "approved" };

    let companies = await CompanyTrust.find(query)
      .sort({ trustScore: -1, lastReviewedAt: -1, createdAt: -1 })
      .lean();

    if (!companies.length) {
      const legacy = await SafeCompany.find(query)
        .sort({ lastReviewedAt: -1, createdAt: -1 })
        .lean();
      companies = legacy;
      return res.json({
        success: true,
        companies: companies.map((c) => formatCompany(c, req.user?._id)),
      });
    }

    res.json({
      success: true,
      companies: companies.map((c) => formatCompanyTrust(c, req.user?._id)),
    });
  } catch (err) {
    console.error("listSafeCompanies:", err);
    res.status(500).json({ success: false, message: "Failed to load companies" });
  }
};

exports.getSafeCompany = async (req, res) => {
  try {
    let company = await CompanyTrust.findById(req.params.id).lean();
    let formatter = formatCompanyTrust;

    if (!company) {
      company = await SafeCompany.findById(req.params.id).lean();
      formatter = formatCompany;
    }

    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    let trustIntelligence = null;
    if (company.trustNodeId) {
      const node = await TrustNode.findById(company.trustNodeId).lean();
      if (node) {
        trustIntelligence = {
          nodes: [
            {
              id: node._id,
              type: node.type,
              displayName: node.displayName,
              trustScore: node.trustScore,
              riskTier: node.riskTier,
            },
          ],
        };
      }
    }

    res.json({
      success: true,
      company: {
        ...formatter(company, req.user?._id),
        reviews: (company.communityRatings || []).map((r) => ({
          id: r._id,
          rating: r.rating,
          review: r.review,
          createdAt: r.createdAt,
        })),
        trustIntelligence,
      },
    });
  } catch (err) {
    console.error("getSafeCompany:", err);
    res.status(500).json({ success: false, message: "Failed to load company" });
  }
};

exports.rateSafeCompany = async (req, res) => {
  try {
    const rating = Number(req.body.rating);
    const review = (req.body.review || "").trim();

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5",
      });
    }

    let company = await CompanyTrust.findById(req.params.id);
    let formatter = formatCompanyTrust;
    if (!company) {
      company = await SafeCompany.findById(req.params.id);
      formatter = formatCompany;
    }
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
      company.communityRatings.push({
        userId: req.user._id,
        rating,
        review,
      });
    }

    company.lastReviewedAt = new Date();
    if (company.verificationStatus === "pending" && company.communityRatings.length >= 3) {
      const avg = averageRating(company.communityRatings);
      if (avg >= 4) company.verificationStatus = "approved";
    }

    await company.save();

    if (company.trustNodeId && rating >= 4) {
      const { appendSignal, recomputeNodeScore } = require("../services/trustScoreEngine");
      await appendSignal(
        company.trustNodeId,
        "community_rating",
        company._id,
        "company_trust",
        `Community rating ${rating}/5`
      );
      await recomputeNodeScore(company.trustNodeId);
    }

    res.json({
      success: true,
      company: formatter(company, req.user._id),
    });
  } catch (err) {
    console.error("rateSafeCompany:", err);
    res.status(500).json({ success: false, message: "Failed to submit rating" });
  }
};

exports.flagSafeCompany = async (req, res) => {
  try {
    const reason = (req.body.reason || "").trim();
    let company = await CompanyTrust.findById(req.params.id);
    let formatter = formatCompanyTrust;
    if (!company) {
      company = await SafeCompany.findById(req.params.id);
      formatter = formatCompany;
    }

    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found" });
    }

    company.verificationStatus = "flagged";
    company.flagReason = reason || "Community concern reported";
    company.lastReviewedAt = new Date();
    await company.save();

    res.json({
      success: true,
      company: formatter(company, req.user._id),
    });
  } catch (err) {
    console.error("flagSafeCompany:", err);
    res.status(500).json({ success: false, message: "Failed to flag company" });
  }
};

exports.getForumMeta = async (_req, res) => {
  res.json({
    success: true,
    scamTypes: SCAM_TYPES,
    discussionTags: DISCUSSION_TAGS,
  });
};
