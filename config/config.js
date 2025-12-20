const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    await mongoose.connect(
      "mongodb+srv://naiela45882_db_user:a2E88BAhZYcJUJRW@cluster0.m29bbfz.mongodb.net/verifycareer?appName=Cluster0"
    );

    console.log("✅ MongoDB connected successfully");
  } catch (error) {
    console.error("❌ MongoDB connection error:", error.message || error);
    process.exit(1);
  }
};

module.exports = connectDB;
