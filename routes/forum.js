const express = require("express");
const auth = require("../middleware/auth");
const optionalAuth = require("../middleware/optionalAuth");
const forumController = require("../controllers/forumController");

const router = express.Router();

router.get("/meta", forumController.getForumMeta);

// Scam reports
router.post("/scam-reports", auth, forumController.createScamReport);
router.get("/scam-reports", optionalAuth, forumController.listScamReports);
router.get("/scam-reports/:id", optionalAuth, forumController.getScamReport);
router.post("/scam-reports/:id/comment", auth, forumController.commentScamReport);
router.delete("/scam-reports/:id", auth, forumController.deleteScamReport);

// Discussions
router.post("/discussions", auth, forumController.createDiscussion);
router.get("/discussions", optionalAuth, forumController.listDiscussions);
router.get("/discussions/:id", optionalAuth, forumController.getDiscussion);
router.post("/discussions/:id/comment", auth, forumController.commentDiscussion);
router.post("/discussions/:id/like", auth, forumController.likeDiscussion);

// Safe companies
router.post("/safe-companies", auth, forumController.createSafeCompany);
router.get("/safe-companies", optionalAuth, forumController.listSafeCompanies);
router.get("/safe-companies/:id", optionalAuth, forumController.getSafeCompany);
router.post("/safe-companies/:id/rate", auth, forumController.rateSafeCompany);
router.post("/safe-companies/:id/flag", auth, forumController.flagSafeCompany);

module.exports = router;
