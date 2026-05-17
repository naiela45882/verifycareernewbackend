const SkillJourney = require("../models/skillJourney");
const { RoadmapItem, ROADMAP_TYPES, ROADMAP_STATUSES } = require("../models/roadmapItem");
const ResumePrimary = require("../models/ResumePrimary");
const {
  extractSkillsFromResume,
  generateDefaultRoadmap,
} = require("../utils/skillExtractionPlaceholder");

function formatRoadmapItem(doc) {
  return {
    id: doc._id,
    type: doc.type,
    title: doc.title,
    description: doc.description,
    status: doc.status,
    skillGroup: doc.skillGroup,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function computeCompletionPercent(items) {
  if (!items.length) return 0;
  const completed = items.filter((i) => i.status === "Completed").length;
  return Math.round((completed / items.length) * 100);
}

function touchWeeklyStreak(journey) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (!journey.lastActivityDate) {
    journey.weeklyStreak = 1;
    journey.lastActivityDate = today;
    return;
  }

  const last = new Date(journey.lastActivityDate);
  const lastDay = new Date(last.getFullYear(), last.getMonth(), last.getDate());
  const diffDays = Math.round((today - lastDay) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return;
  if (diffDays === 1) {
    journey.weeklyStreak = (journey.weeklyStreak || 0) + 1;
  } else {
    journey.weeklyStreak = 1;
  }
  journey.lastActivityDate = today;
}

async function buildJourneyPayload(journey, userId) {
  const items = await RoadmapItem.find({ userId, skillJourneyId: journey._id })
    .sort({ skillGroup: 1, type: 1, createdAt: 1 })
    .lean();

  const roadmap = items.map(formatRoadmapItem);
  const completionPercent = computeCompletionPercent(items);

  return {
    id: journey._id,
    targetRole: journey.targetRole,
    motivation: journey.motivation,
    startDate: journey.startDate,
    expectedTimeline: journey.expectedTimeline,
    existingSkills: journey.existingSkills,
    missingSkills: journey.missingSkills,
    recommendedCerts: journey.recommendedCerts,
    recommendedProjects: journey.recommendedProjects,
    seniorityEstimation: journey.seniorityEstimation,
    progressNotes: journey.progressNotes,
    weeklyStreak: journey.weeklyStreak,
    lastActivityDate: journey.lastActivityDate,
    completionPercent,
    roadmap,
    createdAt: journey.createdAt,
    updatedAt: journey.updatedAt,
  };
}

exports.startJourney = async (req, res) => {
  try {
    const { targetRole, motivation, expectedTimeline } = req.body;

    if (!targetRole?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Target role is required",
      });
    }

    const resume = await ResumePrimary.findOne({ userId: req.user._id }).lean();
    const resumeText = resume?.text || "";
    const analysis = extractSkillsFromResume(targetRole.trim(), resumeText);

    let journey = await SkillJourney.findOne({ userId: req.user._id });

    if (journey) {
      await RoadmapItem.deleteMany({ userId: req.user._id, skillJourneyId: journey._id });
    }

    const journeyData = {
      userId: req.user._id,
      targetRole: targetRole.trim(),
      motivation: motivation?.trim() || "",
      expectedTimeline: expectedTimeline?.trim() || "6 months",
      startDate: new Date(),
      ...analysis,
    };

    if (journey) {
      Object.assign(journey, journeyData);
      touchWeeklyStreak(journey);
      await journey.save();
    } else {
      journey = await SkillJourney.create({
        ...journeyData,
        lastActivityDate: new Date(),
        weeklyStreak: 1,
      });
    }

    const roadmapTemplates = generateDefaultRoadmap(targetRole.trim(), analysis);
    if (roadmapTemplates.length) {
      await RoadmapItem.insertMany(
        roadmapTemplates.map((item) => ({
          ...item,
          userId: req.user._id,
          skillJourneyId: journey._id,
        }))
      );
    }

    const payload = await buildJourneyPayload(journey, req.user._id);

    return res.status(201).json({ success: true, journey: payload });
  } catch (err) {
    console.error("startJourney:", err);
    return res.status(500).json({ success: false, message: "Failed to start skill journey" });
  }
};

exports.getJourney = async (req, res) => {
  try {
    const journey = await SkillJourney.findOne({ userId: req.user._id });

    if (!journey) {
      return res.json({ success: true, journey: null });
    }

    const payload = await buildJourneyPayload(journey, req.user._id);
    return res.json({ success: true, journey: payload });
  } catch (err) {
    console.error("getJourney:", err);
    return res.status(500).json({ success: false, message: "Failed to load skill journey" });
  }
};

exports.addRoadmapItem = async (req, res) => {
  try {
    const journey = await SkillJourney.findOne({ userId: req.user._id });

    if (!journey) {
      return res.status(404).json({
        success: false,
        message: "Start your skill journey first",
      });
    }

    const { type, title, description, status, skillGroup } = req.body;

    if (!ROADMAP_TYPES.includes(type)) {
      return res.status(400).json({ success: false, message: "Invalid roadmap item type" });
    }
    if (!title?.trim()) {
      return res.status(400).json({ success: false, message: "Title is required" });
    }

    const item = await RoadmapItem.create({
      userId: req.user._id,
      skillJourneyId: journey._id,
      type,
      title: title.trim(),
      description: description?.trim() || "",
      status: ROADMAP_STATUSES.includes(status) ? status : "Not Started",
      skillGroup: skillGroup?.trim() || "",
    });

    touchWeeklyStreak(journey);
    await journey.save();

    return res.status(201).json({
      success: true,
      item: formatRoadmapItem(item),
    });
  } catch (err) {
    console.error("addRoadmapItem:", err);
    return res.status(500).json({ success: false, message: "Failed to add roadmap item" });
  }
};

exports.updateRoadmapItem = async (req, res) => {
  try {
    const item = await RoadmapItem.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!item) {
      return res.status(404).json({ success: false, message: "Roadmap item not found" });
    }

    const { title, description, status, type, skillGroup } = req.body;

    if (title !== undefined) item.title = title.trim();
    if (description !== undefined) item.description = description;
    if (type !== undefined && ROADMAP_TYPES.includes(type)) item.type = type;
    if (skillGroup !== undefined) item.skillGroup = skillGroup.trim();
    if (status !== undefined && ROADMAP_STATUSES.includes(status)) {
      item.status = status;
    }

    await item.save();

    const journey = await SkillJourney.findById(item.skillJourneyId);
    if (journey) {
      touchWeeklyStreak(journey);
      await journey.save();
    }

    return res.json({ success: true, item: formatRoadmapItem(item) });
  } catch (err) {
    console.error("updateRoadmapItem:", err);
    return res.status(500).json({ success: false, message: "Failed to update roadmap item" });
  }
};

exports.deleteRoadmapItem = async (req, res) => {
  try {
    const result = await RoadmapItem.deleteOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!result.deletedCount) {
      return res.status(404).json({ success: false, message: "Roadmap item not found" });
    }

    return res.json({ success: true });
  } catch (err) {
    console.error("deleteRoadmapItem:", err);
    return res.status(500).json({ success: false, message: "Failed to delete roadmap item" });
  }
};

exports.addProgressNote = async (req, res) => {
  try {
    const journey = await SkillJourney.findOne({ userId: req.user._id });

    if (!journey) {
      return res.status(404).json({ success: false, message: "Skill journey not found" });
    }

    const text = req.body.text?.trim();
    if (!text) {
      return res.status(400).json({ success: false, message: "Note text is required" });
    }

    journey.progressNotes.push({ text });
    touchWeeklyStreak(journey);
    await journey.save();

    const payload = await buildJourneyPayload(journey, req.user._id);
    return res.json({ success: true, journey: payload });
  } catch (err) {
    console.error("addProgressNote:", err);
    return res.status(500).json({ success: false, message: "Failed to save note" });
  }
};
