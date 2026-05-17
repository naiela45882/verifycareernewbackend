const crypto = require("crypto");
const { normalizeText } = require("./duplicateScamDetector");

module.exports = function documentFingerprint(text = "") {
  const normalized = normalizeText(text);
  return crypto.createHash("sha256").update(normalized).digest("hex");
};
