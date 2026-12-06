# KIRW AI Business Collective — Phase 2

Cloud-deployable Node.js starter orchestrating six AI roles in sequence. Includes browser dashboard, server-side OpenAI-compatible chat-completions adapter, task pipeline, and human review gate.

## Capabilities
- Runs six agent roles in sequence and passes output forward.
- Safe dry-run when no provider key is configured.
- Stores jobs in server memory; restart clears them.
- Records a human review decision.
- Keeps credentials server-side in `.env`.

## Not included
No Payhip, Stripe, PayPal, Gmail, social publishing, or customer-data integration. No persistent database, autonomous publishing, messaging, spending, or guaranteed revenue.

## Run
Requires Node.js 18+. Run `npm install`, copy `.env.example` to `.env`, start with `npm start`, then open `http://localhost:3000`. Add provider credentials only to server-side `.env`. Android can open the hosted dashboard in Chrome; deploy backend to a Node-capable host.

The adapter expects an OpenAI-compatible `/chat/completions` endpoint. Approval records review only; it does not publish or spend. Protect the server environment and avoid submitting sensitive customer data.

## Faceless Content Money Engine

Open `/content` for the rights-aware short-form content workflow. Submit a source URL, a rights basis (ownership, license, permission, or verified public domain), target platforms, and your original commentary. The engine uses the existing server-side model adapter to draft hooks, original scripts, visual plans, captions, and platform adaptations. Every completed draft requires human review before manual export.

This module does not download source media, create finished video files, connect social accounts, schedule or publish posts, or guarantee monetization. Content jobs are currently held in process memory and are cleared when the service restarts. Persistent storage and platform OAuth/API integrations are separate future work.
