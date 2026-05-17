const express = require("express");
const auth = require("../middleware/auth");
const ResumePrimary = require("../models/ResumePrimary");

const router = express.Router();

router.get("/profile", auth, async (req, res) => {
  try {
    const resume = await ResumePrimary.findOne({ userId: req.user._id }).lean();

    res.json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        careerGoal: req.user.careerGoal || "",
      },
      resume: resume
        ? {
            lastAtsScore: resume.lastAtsScore,
            updatedAt: resume.updatedAt,
            hasResume: Boolean(resume.text),
          }
        : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to load profile" });
  }
});

router.patch("/career-goal", auth, async (req, res) => {
  try {
    const { careerGoal } = req.body;
    req.user.careerGoal = typeof careerGoal === "string" ? careerGoal.trim() : "";
    await req.user.save();

    res.json({
      success: true,
      careerGoal: req.user.careerGoal,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Failed to update career goal" });
  }
});

module.exports = router;
