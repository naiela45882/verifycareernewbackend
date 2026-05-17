const { getAuth, clerkClient } = require("@clerk/express");
const User = require("../models/user");

async function findOrCreateUser(clerkUserId) {
  let user = await User.findOne({ clerkId: clerkUserId });

  if (user) {
    return user;
  }

  const clerkUser = await clerkClient.users.getUser(clerkUserId);
  const primaryEmail =
    clerkUser.emailAddresses.find(
      (e) => e.id === clerkUser.primaryEmailAddressId
    )?.emailAddress || clerkUser.emailAddresses[0]?.emailAddress;

  if (!primaryEmail) {
    return null;
  }

  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    primaryEmail.split("@")[0];

  const email = primaryEmail.toLowerCase();
  user = await User.findOne({ email });

  if (user) {
    user.clerkId = clerkUserId;
    if (!user.name) {
      user.name = name;
    }
    await user.save();
    return user;
  }

  try {
    return await User.create({
      clerkId: clerkUserId,
      email,
      name,
    });
  } catch (err) {
    // Dashboard fires several authed requests at once on first sign-in.
    if (err?.code === 11000) {
      const existing = await User.findOne({
        $or: [{ email }, { clerkId: clerkUserId }],
      });
      if (existing) {
        if (!existing.clerkId) {
          existing.clerkId = clerkUserId;
          if (!existing.name) {
            existing.name = name;
          }
          await existing.save();
        }
        return existing;
      }
    }
    throw err;
  }
}

module.exports = async function verifyToken(req, res, next) {
  try {
    const { userId } = getAuth(req);

    if (!userId) {
      const hasBearer = Boolean(req.headers.authorization?.startsWith("Bearer "));
      return res.status(401).json({
        success: false,
        message: hasBearer
          ? "Invalid session — ensure frontend and backend use the same Clerk app keys, then sign in again"
          : "Unauthorized — missing session token",
      });
    }

    const user = await findOrCreateUser(userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error("Auth error:", err.message);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session",
    });
  }
};
