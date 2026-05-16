const fs = require("fs");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const analyzeResume = async (req, res) => {
  try {
    // Check if file exists
    if (!req.file) {
      return res.status(400).json({
        message: "No file uploaded",
      });
    }

    const filePath = req.file.path;
    const mimetype = req.file.mimetype;

    let resumeText = "";

    // PDF FILE
    if (mimetype === "application/pdf") {
      const dataBuffer =
        fs.readFileSync(filePath);

      const data =
        await pdfParse(dataBuffer);

      resumeText = data.text;
    }

    // DOCX FILE
    else if (
      mimetype ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const result =
        await mammoth.extractRawText({
          path: filePath,
        });

      resumeText = result.value;
    }

    // ATS SCORE
    const keywords = [
      "react",
      "node",
      "mongodb",
      "javascript",
      "python",
    ];

    let score = 0;

    keywords.forEach((word) => {
      if (
        resumeText
          .toLowerCase()
          .includes(word)
      ) {
        score += 20;
      }
    });

    if (score > 100) {
      score = 100;
    }

    // DELETE FILE AFTER ANALYSIS
    fs.unlinkSync(filePath);

    res.status(200).json({
      success: true,
      atsScore: score,
      extractedText: resumeText,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

module.exports = {
  analyzeResume,
};