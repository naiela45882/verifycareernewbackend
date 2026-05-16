const express = require("express");

const {
  registerUser,
  loginUser,
  forgotPassword,
} = require("../controllers/authController");

const router = express.Router();

// ======================================
// AUTH ROUTES
// ======================================
router.post(
  "/register",
  registerUser
);

router.post(
  "/login",
  loginUser
);

router.post(
  "/forgot-password",
  forgotPassword
);

module.exports = router;