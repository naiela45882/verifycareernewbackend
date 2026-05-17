const scamPatternEngine = require("./scamPatternEngine");
const behaviourProfiler = require("./behaviourProfiler");

const TIER_LABELS = {
  safe: "Safe",
  suspicious: "Suspicious",
  "high-risk": "High-Risk",
  "confirmed-scam": "Confirmed Scam",
};

function scoreToTier(score) {
  if (score >= 76) return "confirmed-scam";
  if (score >= 51) return "high-risk";
  if (score >= 26) return "suspicious";
  return "safe";
}

function buildRedFlags({ patterns, behaviour, duplicate }) {
  const flags = new Set();

  for (const p of patterns.detectedPatterns || []) {
    flags.add(p.reason || p.type);
  }

  for (const b of behaviour.behaviours || []) {
    flags.add(b.message);
  }

  if (duplicate?.isDuplicate) {
    flags.add(
      `Matches ${duplicate.similarCount} previous scam pattern(s) in our archive`
    );
  }

  return [...flags];
}

module.exports = function computeRiskScore({
  text = "",
  behaviourProfile = {},
  duplicate = {},
}) {
  const patterns = scamPatternEngine({ text, behaviourProfile, duplicate });
  const behaviour =
    behaviourProfile.behaviours != null
      ? behaviourProfile
      : behaviourProfiler(text);

  let score = behaviour.behaviourScore || 0;
  score += (patterns.detectedPatterns?.length || 0) * 12;

  if (duplicate?.isDuplicate) {
    score += duplicate.similarCount >= 2 ? 25 : 15;
  }

  if (patterns.patternConfidence === "high") score += 10;
  else if (patterns.patternConfidence === "medium") score += 5;

  const riskScore = Math.min(100, Math.max(0, Math.round(score)));
  const riskTier = scoreToTier(riskScore);

  return {
    riskScore,
    riskTier,
    riskTierLabel: TIER_LABELS[riskTier],
    redFlags: buildRedFlags({ patterns, behaviour, duplicate }),
    patterns,
    behaviour,
  };
};

module.exports.scoreToTier = scoreToTier;
module.exports.TIER_LABELS = TIER_LABELS;
