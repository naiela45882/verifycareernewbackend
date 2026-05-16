/**
 * Duplicate Scam Detector
 * Compares current job text with previous job texts
 * NO DATABASE QUERIES HERE
 */

function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function similarityScore(a, b) {
  const aWords = new Set(a.split(" "));
  const bWords = new Set(b.split(" "));

  const intersection = [...aWords].filter(word => bWords.has(word));
  return intersection.length / Math.max(aWords.size, 1);
}

module.exports = function detectDuplicateScam(currentText, previousTexts = []) {
  if (!currentText || !Array.isArray(previousTexts)) {
    return {
      isDuplicate: false,
      similarCount: 0,
      confidence: "low",
    };
  }

  const normalizedCurrent = normalizeText(currentText);

  let similarCount = 0;

  for (const prev of previousTexts) {
    if (typeof prev !== "string") continue;

    const normalizedPrev = normalizeText(prev);
    const score = similarityScore(normalizedCurrent, normalizedPrev);

    if (score >= 0.6) {
      similarCount++;
    }
  }

  return {
    isDuplicate: similarCount > 0,
    similarCount,
    confidence:
      similarCount >= 2
        ? "high"
        : similarCount === 1
        ? "medium"
        : "low",
  };
};
