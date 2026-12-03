# Keep It Rollin Worldwide — AI Business Collective

This repository contains both build phases of the KIRW AI Business Collective.

## Repository structure

- `phase-1-revenue-engine/` — responsive local Commander dashboard, starter digital product, prompt library, content calendar, revenue tracker, and Payhip listing copy.
- `phase-2-multi-agent-engine/` — Node.js orchestration starter with six agent roles, sequential handoff, server-side provider configuration, and a human review gate.

## Recommended setup order

1. Review Phase 1 in `phase-1-revenue-engine/README.md`.
2. Open Phase 1's `commander/index.html` locally to use the local dashboard.
3. Review Phase 2 in `phase-2-multi-agent-engine/README.md`.
4. Deploy Phase 2's Node.js server to a Node-capable host.
5. Configure provider credentials only as server-side environment variables. Never commit `.env` or API keys.
6. Test with dry-run mode before adding live provider credentials.
7. Keep human approval enabled. No external publishing, payment, or customer messaging is implemented in this starter.

## Security

- `.env` is excluded by `.gitignore`; commit `.env.example` only.
- Do not put API keys in browser JavaScript, HTML, screenshots, or GitHub issues.
- Do not commit customer personal or payment data.
- Review generated content for accuracy, copyright, privacy, and platform compliance.

## Status

Phase 1 files: built.
Phase 2 orchestration starter: built.
Live integrations and deployment: not yet connected or verified.
Revenue: no sales are claimed by this repository.
