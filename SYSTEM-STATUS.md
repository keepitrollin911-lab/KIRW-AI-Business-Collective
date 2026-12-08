# KIRW release 8.11 reconciliation

## Operational scope
- Phase 1/2: central dashboard and local multi-agent templates; no paid model calls.
- Phase 3–8: local income drafts, approvals, order ingestion, scheduling, workforce coordination and revenue records. External publishing remains disabled.
- Phase 8.7: product factory, buyer/seller archives; manual storefront upload.
- Phase 8.8–8.10: browser media studio, direct authorized media, transcript highlights, optional installed browser speech and AI. No uploaded-file speech recognition or automatic publishing.
- Phase 8.11: release label and health metadata; seller material changes invalidate prior factory approval. Review again before export.

## Operational checks
Render free service follows main; verify actual deployed commit after each merge. Free PostgreSQL instance currently expires 2027-01-07; arrange owner-approved backup and migration before expiry. Do not expose secrets or assume database connectivity from instance status. No paid upgrades authorized. Browser media features require real device testing. CI success does not establish live account authorization, actual revenue or autonomous external execution.
