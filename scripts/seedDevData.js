/**
 * Mock data for Company Lookup and Discussions (dev/demo).
 * Upserted by scripts/seedDev.js — safe to re-run.
 */

const MOCK_COMPANIES = [
  {
    slug: "mock-acme-corp",
    name: "Acme Corporation",
    website: "https://www.acmecorp.example",
    domain: "acmecorp.example",
    description:
      "Enterprise software and cloud services. Strong community trust; domain verified by multiple members.",
    claimStatus: "verified",
    verificationStatus: "approved",
    trustScore: 84,
    communityRatings: [
      { rating: 5, review: "Legitimate employer — clear interview process and official offer letter." },
      { rating: 4, review: "Responded promptly on corporate email; no upfront fees." },
    ],
  },
  {
    slug: "mock-nimbus-tech",
    name: "Nimbus Technologies",
    website: "https://nimbustech.example",
    domain: "nimbustech.example",
    description: "Mid-size SaaS company hiring engineers and designers. Profile not yet claimed by the company.",
    claimStatus: "unclaimed",
    verificationStatus: "pending",
    trustScore: 72,
    communityRatings: [
      { rating: 4, review: "Interview was professional; offer matched market rate." },
    ],
  },
  {
    slug: "mock-horizon-staffing",
    name: "Horizon Staffing LLC",
    website: "https://horizon-staff-now.biz",
    domain: "horizon-staff-now.biz",
    description:
      "Flagged by community: reports of fake job offers, Gmail recruiters, and equipment-fee requests.",
    claimStatus: "unclaimed",
    verificationStatus: "flagged",
    trustScore: 31,
    communityRatings: [
      { rating: 1, review: "Asked for $400 'equipment deposit' before start date." },
      { rating: 2, review: "Recruiter refused video call; only WhatsApp." },
    ],
  },
  {
    slug: "mock-vertex-labs",
    name: "Vertex Labs",
    website: "https://vertexlabs.example",
    domain: "vertexlabs.example",
    description: "Biotech and research tools. Verified employer with positive scan history.",
    claimStatus: "verified",
    verificationStatus: "approved",
    trustScore: 89,
    communityRatings: [
      { rating: 5, review: "Offer letter matched careers@vertexlabs domain." },
    ],
  },
  {
    slug: "mock-pacific-health",
    name: "Pacific Health Systems",
    website: "https://pacifichealth.example",
    domain: "pacifichealth.example",
    description: "Regional healthcare network. Verification pending; mixed community signals.",
    claimStatus: "pending",
    verificationStatus: "pending",
    trustScore: 56,
    communityRatings: [
      { rating: 3, review: "Slow HR response but role appears real on their site." },
    ],
  },
  {
    slug: "mock-zenith-consulting",
    name: "Zenith Consulting Group",
    website: "https://zenithconsulting.example",
    domain: "zenithconsulting.example",
    description: "Management consulting. Unclaimed profile with moderate trust from member scans.",
    claimStatus: "unclaimed",
    verificationStatus: "pending",
    trustScore: 64,
    communityRatings: [],
  },
  {
    slug: "mock-rapidhire-solutions",
    name: "RapidHire Solutions",
    website: "https://rapidhire-solutions.net",
    domain: "rapidhire-solutions.net",
    description:
      "Multiple fraud alerts: impersonation of real brands, urgent Telegram interviews, crypto payment requests.",
    claimStatus: "unclaimed",
    verificationStatus: "flagged",
    trustScore: 24,
    communityRatings: [
      { rating: 1, review: "Job offer PDF had wrong logo and typos." },
      { rating: 1, review: "They wanted my SSN before any interview." },
    ],
  },
  {
    slug: "mock-cloudforge",
    name: "CloudForge Inc",
    website: "https://cloudforge.example",
    domain: "cloudforge.example",
    description: "Cloud infrastructure provider. Highly rated by members; verified domain.",
    claimStatus: "verified",
    verificationStatus: "approved",
    trustScore: 92,
    communityRatings: [
      { rating: 5, review: "Transparent process, official Workday portal." },
      { rating: 5, review: "Recruiter LinkedIn matched company page." },
    ],
  },
];

const MOCK_DISCUSSIONS = [
  {
    title: "[Demo] How do I verify a recruiter email is real?",
    tags: ["Job Search", "Fraud Alert"],
    body: `I got an interview invite from "talent@acme-hiring.com" but the parent domain doesn't match the company site. What should I check before replying?

Things I've tried:
- Googling the recruiter name
- Checking LinkedIn

What else do you use?`,
    comments: [
      {
        body: "Match the domain to the official careers page — if it's Gmail or a random .biz, pause.",
      },
      {
        body: "Run the offer or recruiter message through VerifyCareers scan if you have the text — it flags mismatched domains.",
      },
      {
        body: "Ask for a video call on their corporate Teams/Zoom, not personal WhatsApp.",
        replies: [
          {
            body: "This saved me last month — they refused and ghosted.",
          },
        ],
      },
    ],
  },
  {
    title: "[Demo] Resume keywords for ATS in 2025",
    tags: ["Resume", "Career"],
    body: "Applying to product and data roles. Should I mirror exact phrases from the JD or keep natural language? Curious what actually works with modern ATS.",
    comments: [
      { body: "Mirror important skills from the JD in your skills section and bullets — don't stuff the summary." },
      { body: "Use the Resume Builder + tailor flow here; it aligns wording to the posting." },
    ],
  },
  {
    title: "[Demo] Offer letter red flags to watch for",
    tags: ["Offer Letter", "Fraud Alert"],
    body: "Received a PDF offer that looks polished but asks me to buy equipment upfront. The company name is real — could this still be a scam?",
    comments: [
      {
        body: "Yes — real companies don't ask for equipment deposits before day one. Compare the letter domain to the official site.",
      },
      { body: "Check Company Trust Lookup for the employer name — flagged agencies often reuse real brand names." },
    ],
  },
  {
    title: "[Demo] Switching from finance to product management",
    tags: ["Career"],
    body: "3 years in FP&A, finishing a part-time product course. How do I position my resume for APM roles without looking like a total career hop?",
    comments: [
      { body: "Frame analytics projects as product decisions — shipped dashboards, stakeholder interviews, prioritization." },
      { body: "Create a version in Resume Versions targeted to PM roles with those bullets up top." },
    ],
  },
  {
    title: "[Demo] Is it normal to pay a registration fee for training?",
    tags: ["Fraud Alert"],
    body: "Recruiter says I need to pay $250 for 'onboarding certification' before they submit me to the client. They sent a Stripe link. Legit or no?",
    comments: [
      {
        body: "Almost always a scam. Legitimate employers pay you — you don't pay them for the privilege of working.",
      },
    ],
  },
  {
    title: "[Demo] First remote job interview tips",
    tags: ["Job Search", "Career"],
    body: "Have three video screens this week — all remote-first companies. Anything beyond 'good lighting and quiet room'?",
    comments: [
      { body: "Test your mic 10 min early; have the JD and your resume open in separate tabs." },
      { body: "Prepare 2 questions about team structure and how success is measured in 90 days." },
    ],
  },
  {
    title: "[Demo] How long should my resume be?",
    tags: ["Resume"],
    body: "5 years experience in marketing. Recruiters on TikTok say one page only — mine is two with strong metrics. What do hiring managers actually want?",
    comments: [
      { body: "One page if under ~7 years unless you're senior/technical with publications. Two is fine if every line earns its space." },
    ],
  },
  {
    title: "[Demo] Company ghosted me after final round",
    tags: ["Job Search"],
    body: "Finished final panel two weeks ago. Recruiter said 'decision this week' then stopped replying. Worth a follow-up or move on?",
    comments: [
      { body: "One polite follow-up after 7 business days, then focus elsewhere. Ghosting is common right now unfortunately." },
      { body: "Log the application in your tracker so you don't double-apply if they repost the role.",
      },
    ],
  },
];

module.exports = { MOCK_COMPANIES, MOCK_DISCUSSIONS };
