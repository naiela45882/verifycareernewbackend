const express = require("express");
const auth = require("../middleware/auth");
const trustController = require("../controllers/trustController");

const router = express.Router();

router.post("/offer-letter", auth, trustController.analyzeOfferLetter);
router.post("/recruiter", auth, trustController.verifyRecruiter);

router.get("/history", auth, trustController.listHistory);
router.get("/history/:id", auth, trustController.getScan);
router.delete("/history/:id", auth, trustController.deleteScan);
router.post("/history/:id/publish", auth, trustController.publishAnonymously);

router.get("/lookup", auth, trustController.lookup);
router.get("/nodes/:id", auth, trustController.getNode);
router.get("/signals/feed", auth, trustController.signalsFeed);
router.get("/signals/:id", auth, trustController.getSignal);

router.get("/companies/search", auth, trustController.searchCompanies);
router.get("/companies/:idOrSlug", auth, trustController.getCompany);
router.post("/companies/:id/claim", auth, trustController.claimCompany);
router.post("/companies/:id/verify", auth, trustController.verifyCompany);
router.post("/companies/:id/rate", auth, trustController.rateCompany);

module.exports = router;
