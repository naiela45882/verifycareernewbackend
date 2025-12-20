// routes/jobOffers.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const pdfParse = require("pdf-parse");

// Model (must match EXACT file name: models/OfferLetter.js)
const OfferLetter = require("../models/OfferLetter");

// Auth middleware (single function!)
const verifyToken = require("../middleware/auth");

// -------------------------------------------
// Ensure upload directory exists
// -------------------------------------------
const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "job_letters");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// -------------------------------------------
// Multer storage configuration
// -------------------------------------------
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.floor(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype === "application/pdf") cb(null, true);
  else cb(new Error("Only PDF files allowed"), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// -------------------------------------------
// Field extraction helpers
// -------------------------------------------
const extractCompany = (text) => {
  const m = text.match(/(?:Company|Employer|Offered by)[:\s\-–—]*([^\n]+)/i);
  return m ? m[1].trim() : "";
};

const extractPosition = (text) => {
  const m = text.match(/(?:Position|Role|Designation)[:\s\-–—]*([^\n]+)/i);
  return m ? m[1].trim() : "";
};

const extractSalary = (text) => {
  const m1 = text.match(/(₹|INR|\$)?\s?[\d,]+(?:\.\d+)?(?:\s?(?:per year|annum|pa))?/i);
  if (m1) return m1[0].trim();
  const m2 = text.match(/(?:CTC|Salary)[:\s\-–—]*([^\n]+)/i);
  return m2 ? m2[1].trim() : "";
};

// -------------------------------------------
// Upload Offer Letter Route
// -------------------------------------------
router.post(
  "/upload",
  verifyToken,
  upload.single("jobPdf"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "No PDF file uploaded"
        });
      }

      const pdfBuffer = fs.readFileSync(req.file.path);
      const parsed = await pdfParse(pdfBuffer);
      const pdfText = parsed.text || "";

      const company = extractCompany(pdfText);
      const position = extractPosition(pdfText);
      const salary = extractSalary(pdfText);

      const offer = new OfferLetter({
        user: req.user.id,
        company,
        position,
        salary,
        pdfPath: req.file.path,
        pdfFilename: req.file.filename,
        pdfText
      });

      await offer.save();

      res.json({ success: true, offer });
    } catch (err) {
      console.error("PDF upload error:", err.message);
      res.status(500).json({
        success: false,
        message: err.message || "Server error"
      });
    }
  }
);

// -------------------------------------------
// Get all offer letters for user
// -------------------------------------------
router.get("/", verifyToken, async (req, res) => {
  try {
    const list = await OfferLetter.find({ user: req.user.id })
      .select("-pdfText")
      .sort({ uploadedAt: -1 });

    res.json({ success: true, list });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------
// Get one offer letter
// -------------------------------------------
router.get("/:id", verifyToken, async (req, res) => {
  try {
    const doc = await OfferLetter.findById(req.params.id);

    if (!doc)
      return res.status(404).json({ success: false, message: "Not found" });

    if (doc.user.toString() !== req.user.id)
      return res.status(403).json({ success: false, message: "Forbidden" });

    res.json({ success: true, doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------
// Download PDF
// -------------------------------------------
router.get("/download/:id", verifyToken, async (req, res) => {
  try {
    const doc = await OfferLetter.findById(req.params.id);

    if (!doc)
      return res.status(404).json({ success: false, message: "Not found" });

    if (doc.user.toString() !== req.user.id)
      return res.status(403).json({ success: false, message: "Forbidden" });

    if (!fs.existsSync(doc.pdfPath))
      return res.status(404).json({ success: false, message: "File missing" });

    res.download(doc.pdfPath, doc.pdfFilename);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// -------------------------------------------
// Delete offer letter
// -------------------------------------------
router.delete("/:id", verifyToken, async (req, res) => {
  try {
    const doc = await OfferLetter.findById(req.params.id);

    if (!doc)
      return res.status(404).json({ success: false, message: "Not found" });

    if (doc.user.toString() !== req.user.id)
      return res.status(403).json({ success: false, message: "Forbidden" });

    fs.unlink(doc.pdfPath, (err) => {
      if (err) console.warn("Could not delete file:", err.message);
    });

    await doc.deleteOne();

    res.json({ success: true, message: "Offer letter deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
