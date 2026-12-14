# KIRW — Continuous Implementation Plan
_Last revised 2026-12-14. Verify the deployed commit and current CI before reporting production status._

## Immutable visual baseline
Use the owner-approved master screenshot in ChatGPT Library `/KIRW Approved Command Center Design/KIRW_AI_Business_Collective_Approved_Master_Visual.png` and `public/matrix-quantum-v7/APPROVED_VISUAL_BASELINE.md`.
Do not redesign the layout, add a humanoid robot or chair, replace the gold crown, switch the neon green/purple Matrix palette, or restore Quantum V7 to the header. Landscape phone only, with a compact revenue widget, central crown and GO, 24+ business model bubbles, expanded accounts panel and eleven-button bottom navigation.

## Already present in repository
- Local-first multi-agent runner `server/index.js`, local model fallback, owner guard and explicit review workflow.
- Existing owner automation controls `/automation/`, content plans `/content`, opportunity workspace `/gold-rush`, and Matrix production commander `/matrix-next/`.
- Cinematic cockpit preview `/matrix-quantum-v7/` and convenient redirect `/command`. Revenue and account catalog is now data-driven in `catalog.mjs`.
- Public sanitized read-only `GET /api/cockpit/overview`: registered agents, stored job counts, owner workspace routes, zero-spend safety flags. **Never** expose private job content, credentials or account data through this API.
- Android landscape PWA manifest and crown SVG icon. Responsive Chromium smoke covers 915×412 and 740×360, desktop, portrait fallback, UI interactions and GO demo.
- Crown GO supports owner sign-in, local execution and emergency pause. Digital Products and Prompt Marketplace open Product Factory, which shares the secure owner session and can also sign in directly. Browser coverage exercises local drafts, exact-product review, buyer ZIP download and sign-out. Payhip upload remains manual.

## Work in order; keep each PR small and independently testable
1. **Approved-cockpit release gate:** Ensure `PR #76` tests pass and preview route works; confirm Render deploy commit equals merged main. Do not claim deployment from a GitHub merge alone.
2. **Owner access and persistent state:** Implement secure owner-only session integration, no plaintext secret storage in browser, consistent account status and durable task history. Preserve existing API and authentication.
3. **Real module workspaces:** Revenue bubble actions open authenticated module screens or accurately labeled 'planned' states. Digital products, original content/clipping, SEO, affiliate, store integrations and SaaS are first priorities.
4. **Safe agents and orchestration:** Local-only research and draft jobs with bounded queues, retries, audit logs and explicit review/approval for all writes to external platforms.
5. **Provider connectors:** Support individually authorized Payhip, YouTube, TikTok, Instagram, Facebook, Pinterest, marketplace, payments and analytics connections. Show 'connected' only after a verified handshake. Never collect passwords in UI.
6. **Revenue and activity telemetry:** Show real transaction activity only from confirmed authorized sources. Do not use placeholder dollar amounts as live income; provide disconnected/unverified states.
7. **Installable Android experience:** Verify Android orientation, safe-area touch targets, crown artwork fidelity, PWA installation and optional native wrapper. Preserve responsive desktop support.
8. **Release QA:** CI tests; Playwright screenshot comparisons versus approved baseline; privacy/security review; zero-new-spend verification; Render health and live browser checks. Keep fallback route.

## Safety and no-cost policy
- Budget $0: no new paid services, subscriptions, ad buys, domains, deployments on paid plans or external billable AI calls.
- User authorized routine code/test improvements, not unbounded spending, autonomous posting, purchases or granting third-party permissions.
- GO can execute free local drafts after owner sign-in and explicit confirmation. The visual demo starts no jobs.
- Never state that business engines are generating income or that providers are linked without current supporting evidence.
- Never erase, overwrite or disable current working production business functionality.
- If blocked by OAuth, credentials, real owner account creation or purchases, leave the integration safely disabled and mark the blocker transparently.

## Verification commands and checks
- `npm test`
- `node --check phase-2-multi-agent-engine/public/matrix-quantum-v7/cockpit.mjs`
- `node --check phase-2-multi-agent-engine/public/matrix-quantum-v7/cockpit-live.mjs`
- `node --check phase-2-multi-agent-engine/public/matrix-quantum-v7/catalog.mjs`
- GitHub Action `Quantum V7 landscape cockpit smoke` (includes desktop/Android Chromium)
- Verify `GET /health`, `GET /api/cockpit/overview`, and `GET /command` on **live Render** only after a completed, identified deployment.
