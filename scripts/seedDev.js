/**
 * Seed dev mock data for Company Lookup + Discussions.
 *
 * Usage (from backend/):
 *   npm run seed-dev
 *   npm run seed-dev -- --clear   # remove mock companies & demo discussions only
 *
 * Requires MONGO_URI in .env. Uses the first User in the database (sign in once via the app).
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const mongoose = require("mongoose");
const User = require("../models/User");
const CompanyTrust = require("../models/trust/CompanyTrust");
const DiscussionPost = require("../models/DiscussionPost");
const DiscussionComment = require("../models/DiscussionComment");
const { upsertCompany } = require("../services/entityResolver");
const { MOCK_COMPANIES, MOCK_DISCUSSIONS } = require("./seedDevData");

const MOCK_SLUGS = MOCK_COMPANIES.map((c) => c.slug);
const DEMO_TITLE_PREFIX = "[Demo]";

async function clearMockData() {
  const posts = await DiscussionPost.find({
    title: new RegExp(`^${DEMO_TITLE_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
  }).select("_id");
  const postIds = posts.map((p) => p._id);
  if (postIds.length) {
    await DiscussionComment.deleteMany({ postId: { $in: postIds } });
    await DiscussionPost.deleteMany({ _id: { $in: postIds } });
  }
  await CompanyTrust.deleteMany({ slug: { $in: MOCK_SLUGS } });
  console.log(`Removed ${MOCK_SLUGS.length} mock companies and ${postIds.length} demo discussions.`);
}

async function seedCompanies(seedUser) {
  let count = 0;
  for (const row of MOCK_COMPANIES) {
    const ratings = (row.communityRatings || []).map((r) => ({
      userId: seedUser._id,
      rating: r.rating,
      review: r.review,
      createdAt: new Date(Date.now() - Math.floor(Math.random() * 14) * 86400000),
    }));

    let company = await CompanyTrust.findOneAndUpdate(
      { slug: row.slug },
      {
        name: row.name,
        slug: row.slug,
        website: row.website,
        domain: row.domain,
        description: row.description,
        claimStatus: row.claimStatus,
        verificationStatus: row.verificationStatus,
        trustScore: row.trustScore,
        communityRatings: ratings,
        addedByUserId: seedUser._id,
        verifiedAt: row.claimStatus === "verified" ? new Date() : null,
        verificationMethod: row.claimStatus === "verified" ? "manual" : null,
        lastReviewedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    if (!company.trustNodeId) {
      const { node } = await upsertCompany(company.name, company.domain, company.website);
      if (node) {
        company.trustNodeId = node._id;
        await company.save();
      }
    }
    count++;
  }
  return count;
}

async function createComment(postId, seedUser, authorName, body, parentId = null) {
  return DiscussionComment.create({
    postId,
    userId: seedUser._id,
    authorName,
    body,
    parentId,
  });
}

async function seedDiscussions(seedUser) {
  const authorName = seedUser.name || "Community Member";
  let postCount = 0;
  let commentCount = 0;

  for (const mock of MOCK_DISCUSSIONS) {
    let post = await DiscussionPost.findOne({ title: mock.title });
    if (post) {
      await DiscussionComment.deleteMany({ postId: post._id });
    } else {
      post = new DiscussionPost({
        userId: seedUser._id,
        authorName,
        title: mock.title,
        body: mock.body,
        tags: mock.tags,
        likes: [],
        commentCount: 0,
      });
    }

    post.body = mock.body;
    post.tags = mock.tags;
    post.authorName = authorName;
    await post.save();

    let totalComments = 0;
    for (const c of mock.comments || []) {
      const parent = await createComment(post._id, seedUser, authorName, c.body);
      totalComments++;
      commentCount++;
      for (const reply of c.replies || []) {
        await createComment(post._id, seedUser, authorName, reply.body, parent._id);
        totalComments++;
        commentCount++;
      }
    }

    post.commentCount = totalComments;
    if (totalComments >= 3) {
      post.likes = [seedUser._id];
    }
    await post.save();
    postCount++;
  }

  return { postCount, commentCount };
}

async function main() {
  const clearOnly = process.argv.includes("--clear");

  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI is required in backend/.env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB");

  if (clearOnly) {
    await clearMockData();
    await mongoose.disconnect();
    return;
  }

  const seedUser = await User.findOne().sort({ createdAt: 1 });
  if (!seedUser) {
    console.error(
      "No users in the database. Sign in to the app once (Clerk), then run: npm run seed-dev"
    );
    process.exit(1);
  }

  console.log(`Seeding as user: ${seedUser.name || seedUser.email} (${seedUser._id})`);

  const companies = await seedCompanies(seedUser);
  const { postCount, commentCount } = await seedDiscussions(seedUser);

  console.log(`Seeded ${companies} companies (search e.g. "Acme", "Horizon", "CloudForge").`);
  console.log(`Seeded ${postCount} discussions with ${commentCount} comments.`);
  console.log("\nTry Company Lookup: /trust/company");
  console.log("Try Discussions: /community/discussions");

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
