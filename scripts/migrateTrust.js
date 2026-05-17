/**
 * One-time migration: SafeCompany → CompanyTrust, backfill trust graph from scans/reports.
 * Run: node scripts/migrateTrust.js (from backend/)
 */
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });

const mongoose = require("mongoose");
const SafeCompany = require("../models/SafeCompany");
const ScamReport = require("../models/ScamReport");
const VerificationScan = require("../models/VerificationScan");
const CompanyTrust = require("../models/trust/CompanyTrust");
const SignalReport = require("../models/trust/SignalReport");
const { slugify, extractDomain } = require("../utils/trustKeys");
const { upsertCompany } = require("../services/entityResolver");
const { processEvidence } = require("../services/trustScoreEngine");

async function migrateSafeCompanies() {
  const companies = await SafeCompany.find().lean();
  let migrated = 0;

  for (const c of companies) {
    const existing = await CompanyTrust.findOne({
      migratedFromSafeCompanyId: c._id,
    });
    if (existing) continue;

    const domain = extractDomain("", c.website);
    const slug = slugify(c.name);
    const claimStatus =
      c.verificationStatus === "approved"
        ? "verified"
        : c.verificationStatus === "flagged"
          ? "unclaimed"
          : "unclaimed";

    const company = await CompanyTrust.create({
      name: c.name,
      slug: `${slug}-${String(c._id).slice(-4)}`,
      website: c.website || "",
      domain,
      description: c.description || "",
      claimStatus,
      verificationStatus: c.verificationStatus,
      trustScore: c.verificationStatus === "approved" ? 75 : c.verificationStatus === "flagged" ? 25 : 50,
      communityRatings: c.communityRatings || [],
      lastReviewedAt: c.lastReviewedAt,
      addedByUserId: c.addedByUserId,
      flagReason: c.flagReason || "",
      migratedFromSafeCompanyId: c._id,
      verifiedAt: c.verificationStatus === "approved" ? c.updatedAt : null,
      verificationMethod: c.verificationStatus === "approved" ? "manual" : null,
    });

    const { node } = await upsertCompany(company.name, domain, company.website);
    if (node) {
      company.trustNodeId = node._id;
      await company.save();
    }

    migrated++;
  }

  return migrated;
}

async function backfillScans() {
  const scans = await VerificationScan.find().lean();
  let processed = 0;

  for (const scan of scans) {
    const exists = await SignalReport.findOne({ sourceId: scan._id, source: "verification_scan" });
    if (exists) continue;

    await processEvidence({
      source: "verification_scan",
      sourceId: scan._id,
      userId: scan.userId,
      anonymous: true,
      title: scan.type === "recruiter" ? "Recruiter scan" : "Offer letter scan",
      rawText: scan.text || "",
      fingerprint: scan.fingerprint,
      riskScore: scan.riskScore,
      riskTier: scan.riskTier,
      redFlags: scan.redFlags || scan.flags || [],
      recruiter: scan.recruiter || {},
    });
    processed++;
  }

  return processed;
}

async function backfillScamReports() {
  const reports = await ScamReport.find().lean();
  let processed = 0;

  for (const report of reports) {
    const exists = await SignalReport.findOne({ scamReportId: report._id });
    if (exists) continue;

    const result = await processEvidence({
      source: report.sourceScanId ? "verification_scan" : "manual",
      sourceId: report.sourceScanId || null,
      userId: report.userId,
      anonymous: report.anonymous,
      title: report.title,
      rawText: report.description,
      textExtract: report.textExtract || "",
      fingerprint: report.fingerprint,
      riskScore: report.riskScore,
      riskTier: report.riskTier,
      redFlags: report.redFlags || [],
      scamReasonTags: report.tags || [report.scamType],
      recruiter: report.recruiter || {},
    });

    if (result.signalReport) {
      result.signalReport.scamReportId = report._id;
      await result.signalReport.save();
    }
    processed++;
  }

  return processed;
}

async function main() {
  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI required");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB");

  const companies = await migrateSafeCompanies();
  console.log(`Migrated ${companies} SafeCompany → CompanyTrust`);

  const scans = await backfillScans();
  console.log(`Backfilled ${scans} verification scans`);

  const reports = await backfillScamReports();
  console.log(`Backfilled ${reports} scam reports`);

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
