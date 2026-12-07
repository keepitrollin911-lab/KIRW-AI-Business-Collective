# Phase 3 operations
Default: no paid calls. Leave ALLOW_PAID_AI unset. Free provider slots 1–3 use FREE_AI_N_CONFIRMED_FREE=true, FREE_AI_N_BASE_URL, FREE_AI_N_MODEL, FREE_AI_N_KEY. Verify hard spending caps with the provider before enabling; free labels alone do not guarantee zero charges. Never commit keys.
Dashboard: /gold-rush. Master GO creates a local draft; optional checkbox starts server agents. Local drafts are browser-only. Server jobs are memory-only and capped at 100; at most two concurrent jobs. No publishing or sales integration.
Release gates: npm test, syntax checks, verify dashboard on Android/desktop, verify existing credit/content routes, verify owner sign-in before enabling external providers. Public status routes are not for sensitive data. Use only non-sensitive test goals. Do not enable paid providers.
Rollback: redeploy previously verified main commit in Render if needed.

## Private server workflows
Before deploying this change, set `KIRW_OWNER_TOKEN` as a secret environment variable in Render. Generate a unique random value of at least 32 characters (for example with a password manager); never put it in GitHub, send it in chat, or reuse your provider API key. Leave `ALLOW_PAID_AI` unset. A missing or invalid-length key keeps Commander and Content server routes locked; the health check and Gold Rush's local planner are still available. A provider key is not needed to test sign-in.

Open Commander, Content, or Gold Rush over HTTPS and enter the owner key in the shared sign-in box. The browser receives an HTTPS-only session cookie; the key is not saved by the app. The session lasts up to eight hours and is cleared by signing out or a server restart. Sign out on shared devices. This is a single-owner, single-instance setup. Existing scripts may still use the configured owner key as a bearer credential and should store it securely. Credit Command Center keeps its separate configuration and authorization requirements.
