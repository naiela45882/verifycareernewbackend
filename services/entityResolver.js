const TrustNode = require("../models/trust/TrustNode");
const CompanyTrust = require("../models/trust/CompanyTrust");
const TrustEdge = require("../models/trust/TrustEdge");
const extractRecruiterFromText = require("../utils/recruiterExtractor");
const documentFingerprint = require("../utils/documentFingerprint");
const {
  slugify,
  normalizeEmail,
  extractDomain,
  hashPhone,
  isCorporateDomain,
} = require("../utils/trustKeys");

async function upsertNode(type, canonicalKey, displayName = "", extra = {}) {
  const key = canonicalKey.trim().toLowerCase();
  if (!key) return null;

  const update = {
    displayName: displayName || key,
    lastSignalAt: new Date(),
    ...extra,
  };

  const node = await TrustNode.findOneAndUpdate(
    { type, canonicalKey: key },
    {
      $setOnInsert: { firstSeenAt: new Date(), trustScore: 50 },
      $set: update,
      $addToSet: displayName ? { aliases: displayName } : {},
    },
    { upsert: true, new: true }
  );

  return node;
}

async function upsertCompany(name, domain = "", website = "") {
  const trimmed = (name || "").trim();
  if (!trimmed) return null;

  const slug = slugify(trimmed);
  const domainKey = (domain || extractDomain("", website)).toLowerCase();

  let company = await CompanyTrust.findOne({
    $or: [{ slug }, ...(domainKey ? [{ domain: domainKey }] : [])],
  });

  if (!company) {
    company = await CompanyTrust.create({
      name: trimmed,
      slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
      website: website || "",
      domain: domainKey,
      claimStatus: "unclaimed",
      trustScore: 50,
      verificationStatus: "pending",
    });
  }

  const companyNode = await upsertNode("company", slugify(trimmed), trimmed, {
    companyTrustId: company._id,
    verified: { company: company.claimStatus === "verified", domain: false },
  });

  if (!company.trustNodeId) {
    company.trustNodeId = companyNode._id;
    await company.save();
  }

  return { company, node: companyNode };
}

async function linkEdge(fromNodeId, toNodeId, relation, evidenceId = null) {
  if (!fromNodeId || !toNodeId || String(fromNodeId) === String(toNodeId)) return;

  await TrustEdge.findOneAndUpdate(
    { fromNodeId, toNodeId, relation },
    { evidenceId },
    { upsert: true }
  );
}

/**
 * Resolve entities from recruiter fields, text, or fingerprint.
 * @returns {{ nodes: TrustNode[], edges: Array, company: CompanyTrust|null, extracted: object }}
 */
async function resolveEntities(input = {}) {
  const {
    name = "",
    email = "",
    phone = "",
    company = "",
    org = "",
    text = "",
    fingerprint: providedFingerprint = "",
    jobUrl = "",
  } = input;

  let extracted = { name, email, phone, org: company || org };
  if (text && text.length > 20) {
    const fromText = extractRecruiterFromText(text);
    extracted = {
      name: name || fromText.name,
      email: email || fromText.email,
      phone: phone || fromText.phone,
      org: company || org || fromText.org,
    };
  }

  const nodes = [];
  const edges = [];
  let companyDoc = null;

  const emailNorm = normalizeEmail(extracted.email);
  const domain = extractDomain(emailNorm, "");
  const fp =
    providedFingerprint ||
    (text ? documentFingerprint(text) : "") ||
    documentFingerprint(
      [extracted.name, emailNorm, extracted.phone, extracted.org, jobUrl]
        .filter(Boolean)
        .join("|")
    );

  if (fp) {
    const fpNode = await upsertNode("fingerprint", fp, "Document fingerprint");
    nodes.push(fpNode);
  }

  if (emailNorm) {
    const recruiterNode = await upsertNode("recruiter", emailNorm, extracted.name || emailNorm);
    nodes.push(recruiterNode);

    if (domain && isCorporateDomain(domain)) {
      const domainNode = await upsertNode("domain", domain, domain);
      nodes.push(domainNode);
      await linkEdge(recruiterNode._id, domainNode._id, "uses_domain");
      edges.push({ from: recruiterNode._id, to: domainNode._id, relation: "uses_domain" });

      const { company: c, node: companyNode } = await upsertCompany(
        extracted.org || domain.split(".")[0],
        domain
      );
      companyDoc = c;
      if (companyNode) {
        nodes.push(companyNode);
        await linkEdge(recruiterNode._id, companyNode._id, "works_at");
        await linkEdge(companyNode._id, domainNode._id, "uses_domain");
      }
    }
  }

  if (extracted.phone) {
    const phoneHash = hashPhone(extracted.phone);
    if (phoneHash) {
      const phoneNode = await upsertNode("phone", phoneHash, "Phone");
      nodes.push(phoneNode);
      const recruiterNode = nodes.find((n) => n.type === "recruiter");
      if (recruiterNode) {
        await linkEdge(recruiterNode._id, phoneNode._id, "linked");
      }
    }
  }

  if (extracted.org && !companyDoc) {
    const { company: c, node: companyNode } = await upsertCompany(extracted.org, domain);
    companyDoc = c;
    if (companyNode) nodes.push(companyNode);
  }

  const uniqueNodes = [...new Map(nodes.map((n) => [String(n._id), n])).values()];

  return {
    nodes: uniqueNodes,
    edges,
    company: companyDoc,
    extracted,
    fingerprint: fp,
  };
}

async function lookupEntities({ email, company, text, domain: domainParam }) {
  const nodes = [];
  const riskSignals = [];
  const trustSignals = [];

  if (email) {
    const emailNorm = normalizeEmail(email);
    const node = await TrustNode.findOne({ type: "recruiter", canonicalKey: emailNorm }).lean();
    if (node) nodes.push(node);

    const domain = extractDomain(emailNorm);
    if (domain) {
      const domainNode = await TrustNode.findOne({ type: "domain", canonicalKey: domain }).lean();
      if (domainNode) nodes.push(domainNode);
    }
  }

  if (domainParam) {
    const domainNode = await TrustNode.findOne({
      type: "domain",
      canonicalKey: domainParam.toLowerCase(),
    }).lean();
    if (domainNode) nodes.push(domainNode);
  }

  if (company) {
    const slug = slugify(company);
    const companyTrust = await CompanyTrust.findOne({
      $or: [{ slug }, { name: new RegExp(company.trim(), "i") }],
    }).lean();
    if (companyTrust?.trustNodeId) {
      const node = await TrustNode.findById(companyTrust.trustNodeId).lean();
      if (node) nodes.push(node);
    }
  }

  if (text) {
    const resolved = await resolveEntities({ text });
    for (const n of resolved.nodes) {
      const existing = nodes.find((x) => String(x._id) === String(n._id));
      if (!existing) {
        const lean = n.toObject ? n.toObject() : n;
        nodes.push(lean);
      }
    }
  }

  for (const node of nodes) {
    const reportCount = node.signalCounts?.negative || 0;
    if (reportCount > 0) {
      riskSignals.push({
        type: "prior_reports",
        message: `This ${node.type} has ${reportCount} negative signal(s)`,
        nodeId: node._id,
        trustScore: node.trustScore,
      });
    }
    if (node.verified?.company || node.verified?.domain) {
      trustSignals.push({
        type: "verified",
        message: `Verified ${node.type}`,
        nodeId: node._id,
      });
    }
    if (node.trustScore >= 70 && reportCount === 0) {
      trustSignals.push({
        type: "clean_record",
        message: `No negative reports on record (score ${node.trustScore})`,
        nodeId: node._id,
      });
    }
  }

  return {
    nodes: [...new Map(nodes.map((n) => [String(n._id), n])).values()],
    riskSignals,
    trustSignals,
  };
}

module.exports = {
  upsertNode,
  upsertCompany,
  linkEdge,
  resolveEntities,
  lookupEntities,
};
