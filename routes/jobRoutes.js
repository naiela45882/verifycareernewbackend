const express = require("express");
const router = express.Router();
const verifyToken = require("../middleware/auth");

const {
  createJob,
  getAllJobs,
  getJobById,
  deleteJob,
  analyzeJob,
  getHistory
} = require("../controllers/jobController");

// ===============================
// 🔒 PROTECTED & STATIC ROUTES FIRST
// ===============================
router.post("/analyze", verifyToken, analyzeJob);
router.get("/history", verifyToken, getHistory);

// ===============================
// 📄 CRUD ROUTES
// ===============================
router.post("/", verifyToken, createJob);
router.get("/", getAllJobs);

// ===============================
// ❗ DYNAMIC ROUTES LAST
// ===============================
router.get("/:id", getJobById);
router.delete("/:id", verifyToken, deleteJob);

module.exports = router;
