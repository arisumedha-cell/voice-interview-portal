/*
Voice Interview Portal - Server (Node/Express)
- Verifies payment_reference via Stripe (checkout session id) OR mock verification for manual references.
- Mints OpenAI ephemeral Realtime session and returns it to client.
- Serves static client (public/) for the interview portal.
- Environment variables required:
    OPENAI_API_KEY - your permanent OpenAI API key (server-side only)
    STRIPE_SECRET    - your Stripe secret key (optional, for live Stripe verification)
    USE_STRIPE=true  - set to 'true' if using Stripe; otherwise the server will accept mock refs that start with 'PAID-'
- NOTE: This code is a template. Test in Stripe test mode before going live.
*/

import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";
import path from "path";
import Stripe from "stripe";

dotenv.config();

const app = express();
app.use(express.json());
app.use(express.static("public"));

const OPENAI_KEY = process.env.OPENAI_API_KEY || "";
const STRIPE_SECRET = process.env.STRIPE_SECRET || "";
const USE_STRIPE = (process.env.USE_STRIPE || "false").toLowerCase() === "true";

let stripe = null;
if (USE_STRIPE) {
  if (!STRIPE_SECRET) {
    console.error("Stripe secret missing while USE_STRIPE=true. Exiting.");
    process.exit(1);
  }
  stripe = new Stripe(STRIPE_SECRET, { apiVersion: "2022-11-15" });
}

// Simple payment verification function
async function verifyPayment(payment_reference) {
  if (!payment_reference) return false;
  if (USE_STRIPE) {
    try {
      // payment_reference expected = checkout_session_id
      const session = await stripe.checkout.sessions.retrieve(payment_reference);
      return session && session.payment_status === "paid";
    } catch (err) {
      console.error("Stripe verify error:", err);
      return false;
    }
  } else {
    // Mock flow for manual/bank transfer:
    // Accept any reference that begins with 'PAID-' as verified (admin can add these to a sheet)
    return payment_reference.startsWith("PAID-");
  }
}

// Mint ephemeral OpenAI Realtime session
async function mintEphemeralSession() {
  if (!OPENAI_KEY) throw new Error("OPENAI_API_KEY not set in env");
  const url = "https://api.openai.com/v1/realtime/sessions";
  const body = {
    model: "gpt-4o-realtime-preview", // replace if your account has different realtime model
    voice: "alloy", // preferred TTS voice; change as needed
    // optional: instructions or other session settings
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENAI_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error("OpenAI session mint failed: " + t);
  }
  const data = await res.json();
  // expected to contain something like client_secret or ephemeral token object
  return data;
}

// POST /session
// Input: { payment_reference }
// Returns: { ok: true, session: { ... } } or { ok:false, error: "..." }
app.post("/session", async (req, res) => {
  try {
    const { payment_reference } = req.body;
    if (!payment_reference) return res.status(400).json({ ok:false, error:"missing payment_reference" });

    const verified = await verifyPayment(payment_reference);
    if (!verified) return res.status(403).json({ ok:false, error:"payment not verified" });

    const session = await mintEphemeralSession();
    // You may wish to store a record in DB linking session to payment_reference
    res.json({ ok:true, session });
  } catch (err) {
    console.error("session error:", err);
    res.status(500).json({ ok:false, error: err.message });
  }
});

// Simple health check & index
app.get("/health", (req, res) => res.json({ ok:true, timestamp: Date.now() }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`USE_STRIPE=${USE_STRIPE}`);
});