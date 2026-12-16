# Owner protections

Tested locally with synthetic data in the candidate

- Secure session exchange, expiry, rotation, tamper rejection, mutation guard and protected routes.
- Exact buyer review and revocation, secret and active markup rejection, ZIP filename controls and rejected unapproved copies.
- Independent revision IDs, fixed filenames, read-only CSV, retry handling, stale fingerprint rejection, pause and audit entries.
- Simulated order deduplication, refund handling and blocked paid actions.

Open before full acceptance

- Verify production TLS and cookie behavior, token rotation procedure, least privilege and log redaction. Review all legacy routes, login throttling, request limits, CSP, stored content rendering and audit retention.
- Check that authentication failures clear sensitive UI state, disconnected accounts stop syncing and provider errors never expose credentials.
- Keep payments, customer contact and publishing under independent owner approval. Pattern checks cannot prove rights or factual accuracy.
