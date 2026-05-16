const multer = require("multer");

const path = require("path");

// ======================================
// STORAGE CONFIG
// ======================================
const storage = multer.diskStorage({

  destination: (req, file, cb) => {

    cb(null, "uploads/offers");
  },

  filename: (req, file, cb) => {

    cb(
      null,
      Date.now() +
        path.extname(file.originalname)
    );
  },
});

// ======================================
// FILE FILTER
// ======================================
const fileFilter = (
  req,
  file,
  cb
) => {

  const allowedTypes = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
  ];

  if (
    allowedTypes.includes(
      file.mimetype
    )
  ) {

    cb(null, true);

  } else {

    cb(
      new Error(
        "Only PDF and image files are allowed"
      ),
      false
    );
  }
};

// ======================================
// MULTER CONFIG
// ======================================
const uploadPdf = multer({

  storage,

  limits: {
    fileSize:
      5 * 1024 * 1024,
  },

  fileFilter,
});

module.exports = uploadPdf;