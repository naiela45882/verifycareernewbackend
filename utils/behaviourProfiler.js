/**
 * Behavioural Scam Profiler
 * Detects scammer behavioural patterns
 */

module.exports = function behaviouralScamProfiler(text = "") {
  const lower = text.toLowerCase();

  const behaviours = [];
  let behaviourScore = 0;

  // 🚨 Urgency behaviour
  if (/(urgent|immediate|limited time|join asap)/i.test(lower)) {
    behaviours.push({
      type: "urgency",
      message: "Uses urgency language to pressure quick decisions",
    });
    behaviourScore += 20;
  }

  // 💰 Payment before joining
  if (/(fee|payment|registration|deposit|onboarding charge)/i.test(lower)) {
    behaviours.push({
      type: "upfront_payment",
      message: "Requests payment before onboarding",
    });
    behaviourScore += 30;
  }

  // 🎯 No experience lure
  if (/(no experience|required experience: none|freshers welcome)/i.test(lower)) {
    behaviours.push({
      type: "low_barrier_lure",
      message: "Promises job with no experience required",
    });
    behaviourScore += 15;
  }

  // 🏠 Work from home bait
  if (/(work from home|remote job|wfh)/i.test(lower)) {
    behaviours.push({
      type: "remote_bait",
      message: "Uses work-from-home lure",
    });
    behaviourScore += 10;
  }

  // 🧑‍💼 Fake HR language
  if (/(hr team|dear candidate|dear applicant|human resources)/i.test(lower)) {
    behaviours.push({
      type: "generic_hr_language",
      message: "Uses generic HR-style language",
    });
    behaviourScore += 10;
  }

  // ⚠️ Dangerous combination pattern
  if (
    /(analyst|data entry)/i.test(lower) &&
    /(no experience)/i.test(lower) &&
    /(work from home|remote)/i.test(lower)
  ) {
    behaviours.push({
      type: "too_good_to_be_true_combo",
      message: "Combines WFH + no experience + analyst role",
    });
    behaviourScore += 25;
  }

  return {
    behaviourScore: Math.min(100, behaviourScore),
    behaviours,
    riskLevel:
      behaviourScore >= 60
        ? "high"
        : behaviourScore >= 30
        ? "medium"
        : "low",
  };
};
