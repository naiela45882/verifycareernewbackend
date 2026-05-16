/**
 * Scam Pattern Intelligence Engine
 * Classifies scam type based on behaviour + content
 */

module.exports = function scamPatternEngine({
  text = "",
  behaviourProfile = {},
  duplicate = {},
}) {
  const lower = text.toLowerCase();
  const patterns = [];

  // 🟠 Registration fee scam
  if (/(registration|onboarding|refundable fee|payment)/i.test(lower)) {
    patterns.push({
      type: "registration_fee_scam",
      reason: "Requests money before joining",
    });
  }

  // 🟠 Fake work-from-home scam
  if (
    /(work from home|remote job|wfh)/i.test(lower) &&
    /(no experience)/i.test(lower)
  ) {
    patterns.push({
      type: "fake_wfh_scam",
      reason: "WFH + no experience lure",
    });
  }

  // 🟠 Analyst / professional role scam
  if (
    /(analyst|data analyst|business analyst)/i.test(lower) &&
    /(no experience)/i.test(lower)
  ) {
    patterns.push({
      type: "fake_analyst_role_scam",
      reason: "Professional role advertised with no experience",
    });
  }

  // 🟠 HR impersonation scam
  if (/(dear candidate|hr team|human resources)/i.test(lower)) {
    patterns.push({
      type: "hr_impersonation",
      reason: "Uses generic HR language",
    });
  }

  // 🟠 Duplicate pattern boost
  if (duplicate?.isDuplicate) {
    patterns.push({
      type: "repeated_scam_pattern",
      reason: "Similar scam reported earlier",
    });
  }

  // 🎯 Determine primary pattern
  const primaryPattern =
    patterns.length > 0 ? patterns[0].type : "unknown_pattern";

  // 🎯 Confidence
  const patternConfidence =
    patterns.length >= 3
      ? "high"
      : patterns.length === 2
      ? "medium"
      : "low";

  return {
    primaryPattern,
    detectedPatterns: patterns,
    patternConfidence,
  };
};
