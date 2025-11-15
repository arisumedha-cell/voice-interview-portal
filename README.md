
# Voice Interview Portal — Ready-to-deploy package

This package contains a simple server + client to run **real-time voice interviews** using OpenAI Realtime (WebRTC).

**Files**
- server.js         — Node/Express server to verify payment and mint ephemeral OpenAI realtime sessions
- package.json      — dependencies and start script
- public/index.html — landing page / interview client
- public/client.js  — client WebRTC logic
- README.md         — this file

## Quick setup (minimum coding)

1. Install Node.js (v18+) and npm on your server or local machine.

2. Copy the files to a project folder (or unzip the provided archive).

3. Install dependencies:
   ```bash
   npm install
   ```

4. Set environment variables (create a `.env` file):
   ```
   OPENAI_API_KEY=sk-...
   STRIPE_SECRET=sk_test_...     # optional if you use Stripe
   USE_STRIPE=false              # set true to enable Stripe verification
   PORT=3000
   ```

5. Run the server:
   ```bash
   npm start
   ```

6. Open `http://localhost:3000` in Chrome and test.

## How the flow works

- The client asks the user to enter a `payment_reference`.
- The server verifies the payment:
  - If `USE_STRIPE=true`, it treats the reference as a Stripe checkout session id and checks Stripe for payment status.
  - If `USE_STRIPE=false`, a simple mock rule accepts references that start with `PAID-` (for manual bank transfer flow).
- If verified, the server calls OpenAI to mint an ephemeral realtime session and returns the session object.
- The client uses the ephemeral token to perform a WebRTC SDP exchange with OpenAI Realtime and starts audio chat (mic in / TTS out).
- After the interview, capture the transcript/reports server-side and email feedback to paid clients only.

## Notes & Next steps

- This template uses the OpenAI Realtime `/v1/realtime/sessions` endpoint. The exact response format may vary; adapt `client.js` if OpenAI returns a different token shape (e.g., `client_secret.value`).
- For production, use HTTPS and host on a domain (required for microphone permission).
- Replace mock verification with a proper reconciliation flow (Google Sheets or admin dashboard) if you accept manual transfers.
- Consider adding a DB to store sessions, payments, candidate info, and to mark a session token as single-use.
- Test thoroughly in Stripe test mode before going live.

If you want, I can:
- Provide a live 1-file deploy (e.g., Railway/Render) guide.
- Replace mock payment verification with a no-code Make.com -> Google Sheets reconciliation flow.
- Add email-report automation (SendGrid) to send the paid feedback PDF to clients automatically.
