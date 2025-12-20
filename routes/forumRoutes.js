// routes/forumRoutes.js
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/auth");
const { createForumEntry, getForumEntries } = require("../controllers/forumController");

// POST — create forum entry
router.post("/", verifyToken, createForumEntry);

// GET — fetch all forum entries
router.get("/", getForumEntries);

module.exports = router;
