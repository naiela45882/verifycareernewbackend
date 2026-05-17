/**
 * Scam Pattern Intelligence Engine
 */

module.exports = function scamPatternEngine({
  text = "",
  behaviourProfile = {},
  duplicate = {},
}) {
  const lower = text.toLowerCase();
  const patterns = [];

  if (/(registration|onboarding|refundable fee|upfront payment|wire transfer)/i.test(lower)) {
    patterns.push({
      type: "registration_fee_scam",
      reason: "Requests payment or fees before employment",
    });
  }

  if (
    /(work from home|remote job|wfh)/i.test(lower) &&
    /(no experience|freshers welcome|entry level only)/i.test(lower)
  ) {
    patterns.push({
      type: "fake_wfh_scam",
      reason: "Work-from-home role with no experience requirement",
    });
  }

  if (
    /(analyst|data analyst|business analyst|data entry)/i.test(lower) &&
    /(no experience)/i.test(lower)
  ) {
    patterns.push({
      type: "fake_analyst_role_scam",
      reason: "Professional role advertised with no experience",
    });
  }

  if (/(dear candidate|hr team|human resources department)/i.test(lower)) {
    patterns.push({
      type: "hr_impersonation",
      reason: "Uses generic HR-style language",
    });
  }

  if (/(telegram|whatsapp only|contact on telegram)/i.test(lower)) {
    patterns.push({
      type: "off_platform_contact",
      reason: "Directs communication off official channels",
    });
  }

  if (/(crypto|bitcoin|usdt|gift card|western union)/i.test(lower)) {
    patterns.push({
      type: "payment_red_flag",
      reason: "Mentions unconventional payment methods",
    });
  }

  if (duplicate?.isDuplicate) {
    patterns.push({
      type: "repeated_scam_pattern",
      reason: "Similar content reported in previous scans",
    });
  }

  if (behaviourProfile?.riskLevel === "high") {
    patterns.push({
      type: "high_pressure_behaviour",
      reason: "High-pressure behavioural signals detected",
    });
  }

  const primaryPattern =
    patterns.length > 0 ? patterns[0].type : "unknown_pattern";

  const patternConfidence =
    patterns.length >= 3 ? "high" : patterns.length === 2 ? "medium" : "low";

  return {
    primaryPattern,
    detectedPatterns: patterns,
    patternConfidence,
  };
};
