const fs = require("fs");

const pdfParse = require("pdf-parse");

const Tesseract = require("tesseract.js");

// ======================================
// PDF TEXT EXTRACTION
// ======================================
const extractTextFromPDF =
  async (filePath) => {

    const buffer =
      fs.readFileSync(filePath);

    const data =
      await pdfParse(buffer);

    return data.text || "";
  };

// ======================================
// IMAGE OCR EXTRACTION
// ======================================
const extractTextFromImage =
  async (filePath) => {

    const result =
      await Tesseract.recognize(
        filePath,
        "eng"
      );

    return (
      result.data.text || ""
    );
  };

module.exports = {
  extractTextFromPDF,
  extractTextFromImage,
};