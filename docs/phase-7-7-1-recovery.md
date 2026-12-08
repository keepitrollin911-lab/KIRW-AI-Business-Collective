# Phase 7.7.1 — Recovery and activation gates

The isolated order CI workflow runs a logical snapshot/restore drill with synthetic paid and refunded notifications in separate temporary schemas in its disposable local PostgreSQL database. It checks exact state recovery, partial-refund status and duplicate prevention after reopening connections. It is not a full PostgreSQL backup, a production restore, or evidence that Render is connected.

## Before live ingestion
- Keep KIRW_PAYHIP_INGESTION_ENABLED false until the owner authorizes intake, the owner token and both Payhip secrets are set securely, and database readiness passes.
- A temporary free database is for testing only; record its expiration and keep real customer events out of it. Select durable storage with verified retention and a documented migration plan before live use.
- Verify connectivity from the application using private networking where supported, or a narrowly authorized encrypted connection. Do not open the database to all IPs. No connection strings or secrets in source, CI output or chat.
- Arrange encrypted, access-controlled backups of the entire automation database (not just order summaries), with retention, off-host storage and a designated owner. Test restoration to a separate empty instance using synthetic data before production use. Record backup timestamps, restore results and recovery objectives. Do not upload backups to GitHub or public artifact stores.
- For a real incident, stop webhook delivery and ingestion, preserve original data, restore to a separate instance, verify row counts and event identifiers, reconcile missing events against Payhip, and switch only after owner review. Avoid destructive in-place restores or truncation.
- Check HTTPS and ingress log redaction, capacity and provider delivery; settlement and customer delivery remain unverified. Keep costs at zero unless the owner approves otherwise.

No production credentials, live orders, external messages or purchases are needed for the CI drill. Automatic backup scheduling and production recovery are not implemented by this change.
