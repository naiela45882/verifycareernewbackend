const express = require("express");
const auth = require("../middleware/auth");
const skillJourneyController = require("../controllers/skillJourneyController");

const router = express.Router();

router.post("/start", auth, skillJourneyController.startJourney);
router.get("/", auth, skillJourneyController.getJourney);
router.post("/notes", auth, skillJourneyController.addProgressNote);
router.post("/roadmap", auth, skillJourneyController.addRoadmapItem);
router.put("/roadmap/:id", auth, skillJourneyController.updateRoadmapItem);
router.delete("/roadmap/:id", auth, skillJourneyController.deleteRoadmapItem);

module.exports = router;
