const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDir = "uploads/resumes";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

/** CVParse accepts PDF, DOCX, RTF, and images — not plain .txt (handled locally). */
const CVPARSE_MIME = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "application/rtf",
  "text/rtf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/tiff",
  "image/bmp",
]);

const ALLOWED_MIME = new Set([...CVPARSE_MIME, "text/plain"]);
const ALLOWED_EXT = new Set([
  ".pdf",
  ".docx",
  ".doc",
  ".rtf",
  ".txt",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".tiff",
  ".tif",
  ".bmp",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || "";
    cb(null, `${Date.now()}${ext}`);
  },
});

const uploadResumeFile = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIME.has(file.mimetype) || ALLOWED_EXT.has(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Unsupported file type. Use PDF, DOCX, RTF, image (JPG/PNG/WebP), or plain text (.txt)."
        ),
        false
      );
    }
  },
});

module.exports = uploadResumeFile;
