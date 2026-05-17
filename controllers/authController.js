const User = require("../models/user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// ================================
// ✅ REGISTER USER
// ================================
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // ✅ CHECK IF USER EXISTS
    const existing = await User.findOne({ email });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    // ✅ HASH PASSWORD
    const hashed = await bcrypt.hash(password, 10);

    // ✅ CREATE USER
    const newUser = await User.create({
      name,
      email,
      password: hashed,
    });

    // ✅ RESPONSE
    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
      },
    });

  } catch (error) {
    console.error("REGISTER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Server error during registration",
    });
  }
};

// ================================
// ✅ LOGIN USER
// ================================
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // ✅ FIND USER
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // ✅ CHECK PASSWORD
    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(400).json({
        success: false,
        message: "Wrong password",
      });
    }

    // ✅ CREATE TOKEN
    if (!process.env.JWT_SECRET) {
      return res.status(503).json({
        success: false,
        message: "Authentication is not configured",
      });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    // ✅ RESPONSE
    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Server error during login",
    });
  }
};
// ================================
// ✅ FORGOT PASSWORD
// ================================
const forgotPassword = async (
  req,
  res
) => {

  try {

    const {
      email,
      newPassword,
    } = req.body;

    // ✅ FIND USER
    const user =
      await User.findOne({
        email,
      });

    if (!user) {

      return res.status(404).json({
        success: false,
        message:
          "User not found",
      });
    }
    // ✅ CHECK IF SAME PASSWORD
const isSamePassword =
  await bcrypt.compare(
    newPassword,
    user.password
  );

if (isSamePassword) {

  return res.status(400).json({
    success: false,
    message:
      "New password must be different from old password",
  });
}


    // ✅ HASH NEW PASSWORD
    const hashedPassword =
      await bcrypt.hash(
        newPassword,
        10
      );

    // ✅ UPDATE PASSWORD
    user.password =
      hashedPassword;

    await user.save();

    return res.status(200).json({
      success: true,
      message:
        "Password reset successful",
    });

  } catch (error) {

    console.error(
      "FORGOT PASSWORD ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Server error",
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  forgotPassword,
};