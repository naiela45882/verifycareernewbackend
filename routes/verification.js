const express = require("express");
const auth = require("../middleware/auth");
const verificationController = require("../controllers/verificationController");

const router = express.Router();

router.post("/offer-letter", auth, verificationController.analyzeOfferLetter);
router.post("/recruiter", auth, verificationController.verifyRecruiter);

router.get("/history", auth, verificationController.listHistory);
router.get("/history/:id", auth, verificationController.getScan);
router.delete("/history/:id", auth, verificationController.deleteScan);

router.post("/history/:id/publish", auth, verificationController.publishAnonymously);

module.exports = router;
