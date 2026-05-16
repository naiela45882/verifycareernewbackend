/**
 * Early Scam Warning System
 * Flags emerging high-risk scams with low report count
 */

module.exports = function earlyScamWarning({
  scamScore = 0,
  behaviourProfile = {},
  duplicate = {},
  scamPattern = {},
}) {
  const behaviourScore = behaviourProfile.behaviourScore || 0;
  const duplicateCount = duplicate.similarCount || 0;
  const primaryPattern = scamPattern.primaryPattern || "unknown";

  const isHighRisk =
    scamScore >= 85 &&
    behaviourScore >= 60 &&
    duplicateCount <= 1 &&
    primaryPattern !== "unknown_pattern";

  return {
    isEmergingScam: isHighRisk,
    reason: isHighRisk
      ? "High risk indicators detected with low prior reports"
      : "No early scam warning triggered",
    signals: {
      scamScore,
      behaviourScore,
      duplicateCount,
      primaryPattern,
    },
  };
};
