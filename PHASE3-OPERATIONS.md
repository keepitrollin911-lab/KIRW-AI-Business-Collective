# Phase 3 operations
Default: no paid calls. Leave ALLOW_PAID_AI unset. Free provider slots 1–3 use FREE_AI_N_CONFIRMED_FREE=true, FREE_AI_N_BASE_URL, FREE_AI_N_MODEL, FREE_AI_N_KEY. Verify hard spending caps with the provider before enabling; free labels alone do not guarantee zero charges. Never commit keys.
Dashboard: /gold-rush. Master GO creates a local draft; optional checkbox starts server agents. Local drafts are browser-only. Server jobs are memory-only and capped at 100; at most two concurrent jobs. No publishing or sales integration.
Release gates: npm test, syntax checks, verify dashboard on Android/desktop, verify existing credit/content routes, add authentication and owner-scoped data before exposing sensitive inputs or enabling external providers. Existing public job endpoints are not private. Use only non-sensitive test goals. Do not enable paid providers.
Rollback: redeploy previously verified main commit in Render if needed.
