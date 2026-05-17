const { getAuth } = require("@clerk/express");
const User = require("../models/user");

async function findUserByClerkId(clerkUserId) {
  return User.findOne({ clerkId: clerkUserId });
}

module.exports = async function optionalAuth(req, res, next) {
  try {
    const { userId } = getAuth(req);
    if (userId) {
      const user = await findUserByClerkId(userId);
      if (user) req.user = user;
    }
    next();
  } catch {
    next();
  }
};
