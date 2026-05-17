#!/usr/bin/env node
/**
 * Run: node scripts/check-clerk-keys.js
 * Verifies Clerk keys in backend/.env before starting the API.
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const DEMO_PK =
  "pk_test_ZW5hYmxlZC1tYXJ0ZW4tOTAuY2xlcmsuYWNjb3VudHMuZGV2JA";

const pk = process.env.CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY || "";
const sk = process.env.CLERK_SECRET_KEY || "";

let ok = true;

console.log("\nClerk key check\n----------------");

if (!pk) {
  console.log("❌ Missing CLERK_PUBLISHABLE_KEY in backend/.env");
  ok = false;
} else if (pk === DEMO_PK) {
  console.log("ℹ️  Using Clerk quickstart publishable key (frontend sign-in is fine)");
  console.log("   Backend also needs the matching SECRET from dashboard.clerk.com → claim your app");
} else if (!pk.startsWith("pk_test_") && !pk.startsWith("pk_live_")) {
  console.log("❌ CLERK_PUBLISHABLE_KEY should start with pk_test_ or pk_live_");
  ok = false;
} else {
  console.log("✓ Publishable key is set (not the demo placeholder)");
}

if (!sk) {
  console.log("❌ Missing CLERK_SECRET_KEY in backend/.env");
  ok = false;
} else if (!sk.startsWith("sk_test_") && !sk.startsWith("sk_live_")) {
  console.log("❌ CLERK_SECRET_KEY should start with sk_test_ or sk_live_");
  ok = false;
} else {
  console.log("✓ Secret key format looks valid");
}

async function verifySecret() {
  if (!sk) return;
  try {
    const res = await fetch("https://api.clerk.com/v1/instance", {
      headers: { Authorization: `Bearer ${sk}` },
    });
    const data = await res.json();
    if (!res.ok) {
      console.log("❌ CLERK_SECRET_KEY rejected by Clerk:", data.errors?.[0]?.message || res.status);
      console.log("   Re-copy the secret key from dashboard.clerk.com → API Keys (full key, no spaces)");
      ok = false;
      return;
    }
    console.log("✓ Secret key accepted by Clerk API");
    if (data.publishable_key) {
      console.log("\n  Your app's publishable key should be:");
      console.log(`  CLERK_PUBLISHABLE_KEY=${data.publishable_key}`);
      if (pk !== data.publishable_key) {
        console.log("\n  ⚠️  Your .env publishable key does NOT match this app — update backend + frontend .env");
        ok = false;
      } else {
        console.log("  ✓ Publishable key matches this Clerk application");
      }
    }
  } catch (err) {
    console.log("⚠️  Could not reach Clerk API:", err.message);
  }
}

verifySecret().then(() => {
  console.log(ok ? "\n✅ Clerk keys look good. Restart backend and frontend, then sign out/in.\n" : "\nFix the issues above, then run: npm start\n");
  process.exit(ok ? 0 : 1);
});
