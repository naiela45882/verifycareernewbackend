// models/ForumEntry.js
const mongoose = require("mongoose");

const ForumEntrySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  company: { type: String, required: true },
  scamType: { type: String, required: true }, 
  experience: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("ForumEntry", ForumEntrySchema);
