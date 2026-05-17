const VerificationScan = require("../models/VerificationScan");
const ScamReport = require("../models/ScamReport");
const behaviourProfiler = require("../utils/behaviourProfiler");
const detectDuplicateScam = require("../utils/duplicateScamDetector");
const computeRiskScore = require("../utils/riskScoring");
const { scoreToTier, TIER_LABELS } = require("../utils/riskScoring");
const validateEmail = require("../utils/emailValidator");
const domainRiskLookup = require("../utils/domainRiskLookup");
const recruiterPatternEngine = require("../utils/recruiterPatternEngine");
const extractRecruiterFromText = require("../utils/recruiterExtractor");
const documentFingerprint = require("../utils/documentFingerprint");
const { processEvidence } = require("../services/trustScoreEngine");
const { lookupEntities } = require("../services/entityResolver");

async function loadPriorTexts(userId, excludeId = null) {
  const query = { userId };
  if (excludeId) query._id = { $ne: excludeId };

  const scans = await VerificationScan.find(query)
    .select("text fingerprint type")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  return scans.map((s) => s.text).filter(Boolean);
}

async function buildTrustIntelligence(scan) {
  const lookup = await lookupEntities({
    email: scan.recruiter?.email,
    company: scan.recruiter?.org,
    text: scan.text,
    fingerprint: scan.fingerprint,
  });

  return {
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
  };
}

function formatScanSummary(scan, trustIntelligence = null) {
  return {
    id: scan._id ? String(scan._id) : scan.id,
    type: scan.type,
    riskScore: scan.riskScore,
    riskTier: scan.riskTier,
    riskTierLabel: TIER_LABELS[scan.riskTier] || scan.riskTier,
    fingerprint: scan.fingerprint,
    redFlags: scan.redFlags || [],
    recruiter: scan.recruiter || {},
    trustScore: scan.trustScore,
    badges: scan.badges || [],
    flags: scan.flags || [],
    historyMatches: scan.historyMatches || [],
    text: scan.text,
    publishedAnonymously: scan.publishedAnonymously,
    publishedReportId: scan.publishedReportId
      ? String(scan.publishedReportId)
      : null,
    createdAt: scan.createdAt,
    updatedAt: scan.updatedAt,
    trustIntelligence,
  };
}

function inferScamType(scan) {
  const flags = (scan.redFlags || scan.flags || []).join(" ").toLowerCase();
  const text = (scan.text || "").toLowerCase();

  if (scan.type === "recruiter") return "Fake Recruiter";
  if (/(registration|fee|payment|deposit)/i.test(flags + text)) return "Advance Fee";
  if (/(hr impersonation|generic hr)/i.test(flags)) return "HR Impersonation";
  if (/(work from home|wfh|remote)/i.test(flags + text)) return "Work From Home Scam";
  if (scan.type === "offer-letter") return "Fake Offer Letter";
  return "Job Application Scam";
}

function buildPublishTitle(scan, scamType) {
  const label = scan.type === "recruiter" ? "Recruiter verification" : "Offer letter verification";
  return `${label} · ${scan.riskScore}% risk (${scamType})`;
}

function buildPublishDescription(scan, anonymous = true) {
  const prefix = anonymous
    ? "Shared anonymously from Verification Center."
    : "Shared from Verification Center.";
  const flags = scan.redFlags || scan.flags || [];
  if (flags.length) {
    return `${prefix}\n\nDetected issues:\n${flags.map((f) => `• ${f}`).join("\n")}`;
  }
  const excerpt = (scan.text || "").slice(0, 500);
  return `${prefix}\n\n${excerpt}${scan.text?.length > 500 ? "…" : ""}`;
}

async function createScamReportFromScan(scan, { anonymous = true } = {}) {
  const existing = await ScamReport.findOne({ sourceScanId: scan._id });
  if (existing) return existing;

  const scamType = inferScamType(scan);
  const description = buildPublishDescription(scan, anonymous);
  const summary =
    description.length > 180 ? `${description.slice(0, 177)}…` : description;

  return ScamReport.create({
    userId: scan.userId,
    anonymous,
    title: buildPublishTitle(scan, scamType),
    description,
    scamType,
    textExtract: scan.text || "",
    summary,
    riskScore: scan.riskScore,
    riskTier: scan.riskTier,
    redFlags: scan.redFlags || scan.flags || [],
    recruiter: {
      name: scan.recruiter?.name || "",
      email: scan.recruiter?.email || "",
      phone: scan.recruiter?.phone || "",
    },
    fingerprint: scan.fingerprint,
    sourceScanId: scan._id,
    tags: [scamType],
    comments: [],
  });
}

async function findFingerprintMatches(fingerprint, userId, limit = 10) {
  if (!fingerprint) return [];

  const matches = await VerificationScan.find({
    fingerprint,
    userId: { $ne: userId },
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return matches.map((m) => ({
    scanId: m._id,
    type: m.type,
    riskScore: m.riskScore,
    riskTier: m.riskTier,
    fingerprint: m.fingerprint,
    matchedOn: "fingerprint",
    createdAt: m.createdAt,
  }));
}

exports.analyzeOfferLetter = async (req, res) => {
  try {
    const text = typeof req.body.text === "string" ? req.body.text.trim() : "";

    if (!text || text.length < 40) {
      return res.status(400).json({
        success: false,
        message: "Offer letter text must be at least 40 characters",
      });
    }

    const priorTexts = await loadPriorTexts(req.user._id);
    const duplicate = detectDuplicateScam(text, priorTexts);
    const behaviourProfile = behaviourProfiler(text);
    const analysis = computeRiskScore({ text, behaviourProfile, duplicate });
    const recruiter = extractRecruiterFromText(text);
    const fingerprint = documentFingerprint(text);

    const scan = await VerificationScan.create({
      userId: req.user._id,
      type: "offer-letter",
      riskScore: analysis.riskScore,
      riskTier: analysis.riskTier,
      text,
      fingerprint,
      redFlags: analysis.redFlags,
      recruiter,
    });

    const trustResult = await processEvidence({
      source: "offer_letter",
      sourceId: scan._id,
      userId: req.user._id,
      anonymous: true,
      title: "Offer letter scan",
      rawText: text,
      fingerprint,
      riskScore: analysis.riskScore,
      riskTier: analysis.riskTier,
      redFlags: analysis.redFlags,
      recruiter,
    });

    const lookup = await lookupEntities({ text, email: recruiter.email, company: recruiter.org });

    res.json({
      success: true,
      riskScore: analysis.riskScore,
      riskTier: analysis.riskTier,
      riskTierLabel: analysis.riskTierLabel,
      redFlags: analysis.redFlags,
      recruiter,
      fingerprint,
      scanId: scan._id,
      trustIntelligence: {
        nodes: trustResult.nodes,
        riskSignals: lookup.riskSignals,
        trustSignals: lookup.trustSignals,
      },
    });
  } catch (err) {
    console.error("analyzeOfferLetter:", err);
    res.status(500).json({ success: false, message: "Offer letter verification failed" });
  }
};

exports.verifyRecruiter = async (req, res) => {
  try {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim();
    const phone = (req.body.phone || "").trim();
    const company = (req.body.company || "").trim();
    const jobUrl = (req.body.jobUrl || "").trim();

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Recruiter name and email are required",
      });
    }

    const emailCheck = await validateEmail(email);
    const domain = emailCheck.domain || email.split("@")[1] || "";
    const domainRisk = domainRiskLookup(domain);
    const patterns = recruiterPatternEngine({ name, email, phone, company, jobUrl });

    const flags = [
      ...patterns.flags,
      ...emailCheck.flags,
      ...domainRisk.flags,
    ];

    let riskPoints = patterns.riskPoints + domainRisk.riskPoints;
    if (emailCheck.disposable) riskPoints += 35;
    if (!emailCheck.hasMx) riskPoints += 20;
    if (!emailCheck.valid) riskPoints += 25;

    const fingerprint = documentFingerprint(
      `${name}|${email}|${phone}|${company}|${jobUrl}`.toLowerCase()
    );

    const globalMatches = await findFingerprintMatches(fingerprint, req.user._id);
    const ownFingerprintMatches = await VerificationScan.find({
      userId: req.user._id,
      fingerprint,
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    if (globalMatches.length || ownFingerprintMatches.length > 1) {
      flags.push("Matches fingerprint from a previous scan in archive");
      riskPoints += 20;
    }

    const userPrior = await VerificationScan.find({
      userId: req.user._id,
      type: "recruiter",
      "recruiter.email": email.toLowerCase(),
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const historyMatches = [
      ...globalMatches,
      ...ownFingerprintMatches.map((s) => ({
        scanId: s._id,
        type: s.type,
        riskScore: s.riskScore,
        riskTier: s.riskTier,
        fingerprint: s.fingerprint,
        matchedOn: "your archive fingerprint",
        createdAt: s.createdAt,
      })),
      ...userPrior.map((s) => ({
        scanId: s._id,
        type: s.type,
        riskScore: s.riskScore,
        riskTier: s.riskTier,
        fingerprint: s.fingerprint,
        matchedOn: "same email",
        createdAt: s.createdAt,
      })),
    ].slice(0, 10);

    const riskScore = Math.min(100, riskPoints);
    const trustScore = Math.max(0, 100 - riskScore);
    const riskTier = scoreToTier(riskScore);

    const badges = [];
    if (trustScore >= 75 && emailCheck.hasMx && !emailCheck.disposable) {
      badges.push("Corporate email verified");
    }
    if (jobUrl && !flags.some((f) => f.includes("job post URL"))) {
      badges.push("Job URL provided");
    }
    if (trustScore >= 60) badges.push("Low pattern risk");
    if (emailCheck.disposable) badges.push("Disposable email flagged");
    if (globalMatches.length) badges.push("Prior scam fingerprint match");

    const scan = await VerificationScan.create({
      userId: req.user._id,
      type: "recruiter",
      riskScore,
      riskTier,
      trustScore,
      text: [name, company, email, phone, jobUrl].filter(Boolean).join("\n"),
      fingerprint,
      flags,
      badges,
      historyMatches,
      recruiter: { name, email, phone, org: company },
    });

    const extraSignals = [];
    if (emailCheck.disposable) {
      extraSignals.push({ type: "disposable_email", nodeType: "recruiter", label: "Disposable email" });
    }
    if (!emailCheck.hasMx) {
      extraSignals.push({ type: "domain_mx_fail", nodeType: "domain", label: "MX record missing" });
    }
    if (emailCheck.hasMx && !emailCheck.disposable) {
      extraSignals.push({ type: "domain_mx_valid", nodeType: "domain", label: "Valid MX records" });
    }

    const trustResult = await processEvidence({
      source: "verification_scan",
      sourceId: scan._id,
      userId: req.user._id,
      anonymous: true,
      title: `Recruiter signal: ${name}`,
      rawText: scan.text,
      fingerprint,
      riskScore,
      riskTier,
      redFlags: flags,
      recruiter: { name, email, phone, org: company },
      signals: extraSignals,
    });

    const lookup = await lookupEntities({ email, company, text: scan.text });

    const priorReportCount = lookup.nodes.reduce(
      (sum, n) => sum + (n.signalCounts?.negative || 0),
      0
    );

    res.json({
      success: true,
      trustScore,
      riskScore,
      riskTier,
      riskTierLabel: TIER_LABELS[riskTier],
      badges,
      flags,
      historyMatches,
      scanId: scan._id,
      priorReportCount,
      trustIntelligence: {
        nodes: trustResult.nodes,
        riskSignals: lookup.riskSignals,
        trustSignals: lookup.trustSignals,
      },
    });
  } catch (err) {
    console.error("verifyRecruiter:", err);
    res.status(500).json({ success: false, message: "Recruiter verification failed" });
  }
};

exports.listHistory = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const [scans, total] = await Promise.all([
      VerificationScan.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("-text")
        .lean(),
      VerificationScan.countDocuments({ userId: req.user._id }),
    ]);

    res.json({
      success: true,
      scans: scans.map((s) => ({
        id: s._id,
        type: s.type,
        riskScore: s.riskScore,
        riskTier: s.riskTier,
        riskTierLabel: TIER_LABELS[s.riskTier],
        fingerprint: s.fingerprint,
        trustScore: s.trustScore,
        publishedAnonymously: s.publishedAnonymously,
        publishedReportId: s.publishedReportId,
        createdAt: s.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    console.error("listHistory:", err);
    res.status(500).json({ success: false, message: "Failed to load scan history" });
  }
};

exports.getScan = async (req, res) => {
  try {
    const scan = await VerificationScan.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).lean();

    if (!scan) {
      return res.status(404).json({ success: false, message: "Scan not found" });
    }

    let trustIntelligence = null;
    try {
      trustIntelligence = await buildTrustIntelligence(scan);
    } catch (lookupErr) {
      console.error("getScan trustIntelligence:", lookupErr);
    }
    res.json({ success: true, scan: formatScanSummary(scan, trustIntelligence) });
  } catch (err) {
    console.error("getScan:", err);
    res.status(500).json({ success: false, message: "Failed to load scan" });
  }
};

exports.deleteScan = async (req, res) => {
  try {
    const result = await VerificationScan.deleteOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!result.deletedCount) {
      return res.status(404).json({ success: false, message: "Scan not found" });
    }

    res.json({ success: true, message: "Scan deleted" });
  } catch (err) {
    console.error("deleteScan:", err);
    res.status(500).json({ success: false, message: "Failed to delete scan" });
  }
};

exports.publishScan = async (req, res) => {
  try {
    const anonymous = req.body?.anonymous !== false;
    const scan = await VerificationScan.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!scan) {
      return res.status(404).json({ success: false, message: "Scan not found" });
    }

    let report;
    if (scan.publishedReportId) {
      report = await ScamReport.findById(scan.publishedReportId);
    }
    if (!report) {
      report = await createScamReportFromScan(scan, { anonymous });
    } else {
      report.anonymous = anonymous;
      report.description = buildPublishDescription(scan, anonymous);
      await report.save();
    }

    scan.publishedAnonymously = anonymous;
    scan.publishedReportId = report._id;
    await scan.save();

    await processEvidence({
      source: "verification_scan",
      sourceId: scan._id,
      userId: scan.userId,
      anonymous,
      title: report.title,
      rawText: scan.text || report.description,
      fingerprint: scan.fingerprint || report.fingerprint,
      riskScore: scan.riskScore,
      riskTier: scan.riskTier,
      redFlags: scan.redFlags || scan.flags || report.redFlags,
      scamReasonTags: report.tags || [report.scamType],
      recruiter: scan.recruiter || report.recruiter,
    });

    const reportId = String(report._id);

    res.json({
      success: true,
      message: anonymous
        ? "Published anonymously to community scam reports"
        : "Published to community scam reports",
      anonymous,
      scamReportId: reportId,
      report: {
        id: reportId,
        title: report.title,
        riskScore: report.riskScore,
        anonymous,
      },
    });
  } catch (err) {
    console.error("publishScan:", err);
    res.status(500).json({ success: false, message: "Failed to publish scan" });
  }
};

exports.publishAnonymously = exports.publishScan;
