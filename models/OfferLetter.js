const mongoose = require("mongoose");

const OfferLetterSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  company: { type: String },
  position: { type: String },
  salary: { type: String },
  pdfPath: { type: String, required: true },
  pdfFilename: { type: String },
  pdfText: { type: String },
  uploadedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("OfferLetter", OfferLetterSchema);
