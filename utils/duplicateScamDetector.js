/**
 * Duplicate scam detector — compares normalized text against prior samples
 */

function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function similarityScore(a, b) {
  const aWords = new Set(a.split(" ").filter(Boolean));
  const bWords = new Set(b.split(" ").filter(Boolean));
  if (!aWords.size || !bWords.size) return 0;

  const intersection = [...aWords].filter((word) => bWords.has(word));
  return intersection.length / Math.max(aWords.size, bWords.size);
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
    if (typeof prev !== "string" || !prev.trim()) continue;

    const score = similarityScore(normalizedCurrent, normalizeText(prev));
    if (score >= 0.6) similarCount++;
  }

  return {
    isDuplicate: similarCount > 0,
    similarCount,
    confidence:
      similarCount >= 2 ? "high" : similarCount === 1 ? "medium" : "low",
  };
};

module.exports.normalizeText = normalizeText;
