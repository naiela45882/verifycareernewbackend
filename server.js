require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const { clerkMiddleware } = require("@clerk/express");
const { apiLimiter } = require("./middleware/rateLimit");

const app = express();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// ======================================
// ✅ IMPORT ROUTES
// ======================================
const uploadRoutes = require("./routes/uploadRoutes");

const chatbotRoutes = require("./routes/chatbotRoutes");

const resumeRoutes = require("./routes/resumeRoutes");

const forumRoutes = require("./routes/forum");

const userRoutes = require("./routes/userRoutes");
const verificationRoutes = require("./routes/verification");
const trustRoutes = require("./routes/trust");
const applicationRoutes = require("./routes/applicationRoutes");
const skillJourneyRoutes = require("./routes/skillJourneyRoutes");
// ======================================
// ✅ MIDDLEWARES
// ======================================
// macOS AirPlay uses port 5000 — use 5001 locally (see .env PORT)
const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
].filter(Boolean);

// Vercel preview/production URLs (set FRONTEND_URL on Render for explicit allowlist)
const VERCEL_ORIGIN_RE = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i;

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  if (VERCEL_ORIGIN_RE.test(origin)) return true;
  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(helmet());
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({ extended: true }));

const clerkPublishableKey =
  process.env.CLERK_PUBLISHABLE_KEY ||
  process.env.VITE_CLERK_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

if (!clerkPublishableKey || !clerkSecretKey) {
  console.error("\n❌ Clerk is not configured for the backend.");
  console.error("   backend/.env needs BOTH keys from the same Clerk app:");
  console.error("   CLERK_PUBLISHABLE_KEY=pk_test_...  (same as frontend VITE_ key)");
  console.error("   CLERK_SECRET_KEY=sk_test_...       (from dashboard → API Keys)");
  console.error(
    "\n   Using Clerk's quickstart publishable key? Sign in at dashboard.clerk.com"
  );
  console.error(
    "   and claim your app to get the matching secret key.\n"
  );
  if (!clerkPublishableKey) console.error("   Missing: CLERK_PUBLISHABLE_KEY");
  if (!clerkSecretKey) console.error("   Missing: CLERK_SECRET_KEY");
  process.exit(1);
}

app.use(
  clerkMiddleware({
    publishableKey: clerkPublishableKey,
    secretKey: clerkSecretKey,
  })
);

app.use("/api", apiLimiter);

console.log("✅ Server middlewares loaded...");

// ======================================
// ✅ ROUTES
// ======================================
app.use("/api/upload", uploadRoutes);

app.use("/api/chatbot", chatbotRoutes);

app.use("/api/forum", forumRoutes);
// ✅ Resume Analyzer Route
app.use("/api/resume", resumeRoutes);

app.use("/api/user", userRoutes);

app.use("/api/verification", verificationRoutes);
app.use("/api/trust", trustRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/skill-journey", skillJourneyRoutes);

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
    const port = Number(process.env.PORT) || 5001;
    app.listen(port, () => {
      console.log(`🔥 Server running on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error(
      "❌ MongoDB connection failed:",
      error
    );
  });