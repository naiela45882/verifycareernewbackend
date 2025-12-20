// routes/userRoutes.js
const express = require("express");
const router = express.Router();

const { registerUser, loginUser, testUser } = require("../controllers/userController");

// Routes
router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/test", testUser);

module.exports = router;
