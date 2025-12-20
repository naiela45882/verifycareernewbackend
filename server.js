// server.js
// -------------------------------------------
// Load environment variables FIRST
// -------------------------------------------
require("dotenv").config();
console.log("Loaded JWT_SECRET:", process.env.JWT_SECRET);
console.log("Using Mongo URI:", process.env.MONGO_URI);
console.log("Gemini key loaded:", process.env.GEMINI_API_KEY);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();

// -------------------------------------------
// Middlewares
// -------------------------------------------
app.use(cors());
app.use(express.json());
console.log("Server middlewares loaded...");

// -------------------------------------------
// 🔍 TEST GEMINI ENDPOINT
// -------------------------------------------
app.get("/test-gemini", async (req, res) => {
  try {
    const { GoogleGenerativeAI } = require("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash"
    });

    const result = await model.generateContent(
      "Say hello from VerifyCareer backend"
    );
    const text = result.response.text();

    res.json({ ok: true, text });
  } catch (err) {
    res.json({ ok: false, error: err.message });
  }
});

// -------------------------------------------
// ROUTES IMPORTS
// -------------------------------------------
const jobRoutes = require("./routes/jobRoutes");
const userRoutes = require("./routes/userRoutes");
const jobOffersRouter = require("./routes/jobOffers");
const forumRoutes = require("./routes/forumRoutes"); // NEW FORUM ROUTES

// -------------------------------------------
// ROUTES MOUNT
// -------------------------------------------
app.use("/api/jobs", jobRoutes);
app.use("/api/users", userRoutes);
app.use("/api/job-offers", jobOffersRouter);
app.use("/api/forum", forumRoutes); // COMMUNITY FORUM ENDPOINT

// -------------------------------------------
// Ensure uploads directory exists
// -------------------------------------------
const UPLOADS_PATH = path.join(__dirname, "uploads", "job_letters");
fs.mkdirSync(UPLOADS_PATH, { recursive: true });

// -------------------------------------------
// MongoDB Connection (Mongoose 7+ syntax)
// -------------------------------------------
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/verifycareer";

mongoose
  .connect(MONGO_URI)
  .then(() => console.log("MongoDB connected ✔️"))
  .catch((err) => console.log("MongoDB Error ❌:", err));

// -------------------------------------------
// Basic health check
// -------------------------------------------
app.get("/health", (req, res) => {
  res.json({
    ok: true,
    time: new Date().toISOString(),
  });
});

// -------------------------------------------
// Central Error Handler
// -------------------------------------------
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  const status = err.status || 500;
  res
    .status(status)
    .json({ success: false, message: err.message || "Server error" });
});

// -------------------------------------------
// Start Server + graceful shutdown
// -------------------------------------------
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🔥 Server running on http://localhost:${PORT}`);
});

// Graceful shutdown (CTRL + C)
process.on("SIGINT", async () => {
  console.log("SIGINT received — closing server...");
  server.close();
  try {
    await mongoose.disconnect();
    console.log("MongoDB disconnected");
  } catch (e) {
    console.warn("Error disconnecting MongoDB:", e.message);
  }
  process.exit(0);
});
