/**
 * Placeholder for future AI-generated application insights.
 */
function generateApplicationInsights(application) {
  const company = application.companyName || "this company";
  const title = application.jobTitle || "this role";

  return [
    `Focus your follow-up on ${title} specifics at ${company}.`,
    "Align your resume bullets with keywords from the job description.",
    "Prepare 2–3 stories that demonstrate impact in similar environments.",
  ].join("\n\n");
}

module.exports = { generateApplicationInsights };
