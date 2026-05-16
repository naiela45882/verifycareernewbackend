require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

// ======================================
// ✅ IMPORT ROUTES
// ======================================
const uploadRoutes = require("./routes/uploadRoutes");

const authRoutes = require("./routes/authRoutes");

const chatbotRoutes = require("./routes/chatbotRoutes");

const resumeRoutes = require("./routes/resumeRoutes");

const communityRoutes =
  require("./routes/communityRoutes");
// ======================================
// ✅ MIDDLEWARES
// ======================================
app.use(cors());

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

console.log("✅ Server middlewares loaded...");

// ======================================
// ✅ ROUTES
// ======================================
app.use("/api/upload", uploadRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/chatbot", chatbotRoutes);

app.use(
  "/api/community",
  communityRoutes
);
// ✅ Resume Analyzer Route
app.use("/api/resume", resumeRoutes);

// ======================================
// ✅ DEFAULT ROUTE
// ======================================
app.get("/", (req, res) => {
  res.send("🚀 VerifyCareers Backend Running");
});

// ======================================
// ✅ CONNECT MONGODB
// ======================================
console.log("🔄 Connecting to MongoDB...");

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connected");

    // ======================================
    // ✅ START SERVER
    // ======================================
    app.listen(process.env.PORT || 5000, () => {
      console.log(
        `🔥 Server running on http://localhost:${
          process.env.PORT || 5000
        }`
      );
    });
  })
  .catch((error) => {
    console.error(
      "❌ MongoDB connection failed:",
      error
    );
  });