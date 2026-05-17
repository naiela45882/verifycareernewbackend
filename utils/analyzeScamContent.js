const ScamReport = require("../models/ScamReport");
const behaviourProfiler = require("./behaviourProfiler");
const detectDuplicateScam = require("./duplicateScamDetector");
const computeRiskScore = require("./riskScoring");
const extractRecruiterFromText = require("./recruiterExtractor");
const documentFingerprint = require("./documentFingerprint");

async function loadPriorTexts(excludeId = null) {
  const query = {};
  if (excludeId) query._id = { $ne: excludeId };

  const reports = await ScamReport.find(query)
    .select("description textExtract")
    .sort({ createdAt: -1 })
    .limit(300)
    .lean();

  return reports
    .map((r) => [r.description, r.textExtract].filter(Boolean).join("\n"))
    .filter(Boolean);
}

module.exports = async function analyzeScamContent(text = "", options = {}) {
  const combined = text.trim();
  if (!combined) {
    return {
      riskScore: 0,
      riskTier: "safe",
      redFlags: [],
      recruiter: { name: "", email: "", phone: "", org: "" },
      fingerprint: "",
    };
  }

  const priorTexts = await loadPriorTexts(options.excludeReportId);
  const duplicate = detectDuplicateScam(combined, priorTexts);
  const behaviourProfile = behaviourProfiler(combined);
  const analysis = computeRiskScore({ text: combined, behaviourProfile, duplicate });
  const recruiter = extractRecruiterFromText(combined);
  const fingerprint = documentFingerprint(combined);

  return {
    riskScore: analysis.riskScore,
    riskTier: analysis.riskTier,
    redFlags: analysis.redFlags,
    recruiter: {
      name: recruiter.name,
      email: recruiter.email,
      phone: recruiter.phone,
      org: recruiter.org,
    },
    fingerprint,
  };
};
