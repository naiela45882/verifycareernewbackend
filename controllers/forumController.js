// controllers/forumController.js
const ForumEntry = require("../models/ForumEntry");

// Create a forum entry
exports.createForumEntry = async (req, res) => {
  try {
    const { company, scamType, experience } = req.body;

    if (!company || !scamType || !experience) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    const entry = new ForumEntry({
      user: req.user.id,
      company,
      scamType,
      experience
    });

    await entry.save();

    res.json({ success: true, entry });

  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Get all forum entries
exports.getForumEntries = async (req, res) => {
  try {
    const entries = await ForumEntry.find().populate("user", "name email").sort({ createdAt: -1 });

    res.json({ success: true, entries });

  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
