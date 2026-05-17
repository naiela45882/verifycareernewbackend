/**
 * Behavioural scam profiler for offer letter text
 */

module.exports = function behaviourProfiler(text = "") {
  const lower = text.toLowerCase();
  const behaviours = [];
  let behaviourScore = 0;

  if (/(urgent|immediate|limited time|join asap|act now|expires today)/i.test(lower)) {
    behaviours.push({
      type: "urgency",
      message: "Uses urgency language to pressure quick decisions",
    });
    behaviourScore += 20;
  }

  if (/(fee|payment|registration|deposit|onboarding charge|processing fee)/i.test(lower)) {
    behaviours.push({
      type: "upfront_payment",
      message: "Requests payment before onboarding",
    });
    behaviourScore += 30;
  }

  if (/(no experience|required experience: none|freshers welcome)/i.test(lower)) {
    behaviours.push({
      type: "low_barrier_lure",
      message: "Promises employment with no experience required",
    });
    behaviourScore += 15;
  }

  if (/(work from home|remote job|wfh)/i.test(lower)) {
    behaviours.push({
      type: "remote_bait",
      message: "Uses work-from-home lure",
    });
    behaviourScore += 10;
  }

  if (/(hr team|dear candidate|dear applicant|human resources)/i.test(lower)) {
    behaviours.push({
      type: "generic_hr_language",
      message: "Uses generic HR-style language",
    });
    behaviourScore += 10;
  }

  if (
    /(analyst|data entry)/i.test(lower) &&
    /(no experience)/i.test(lower) &&
    /(work from home|remote)/i.test(lower)
  ) {
    behaviours.push({
      type: "too_good_to_be_true_combo",
      message: "Combines remote work, no experience, and analyst role",
    });
    behaviourScore += 25;
  }

  return {
    behaviourScore: Math.min(100, behaviourScore),
    behaviours,
    riskLevel:
      behaviourScore >= 60 ? "high" : behaviourScore >= 30 ? "medium" : "low",
  };
};
