# Integrations

No live synchronization or successful account verification was observed in this session.

| Service | Supported path | Permission and next step |
|---|---|---|
| Payhip | Manual upload, read-only coupon check, optional payment and refund notifications | Owner manages server key. Verify storage and confidential ingress before authorizing notifications |
| YouTube and Pinterest | Existing server adapters | Check provider permissions, verify read access, record last success and test revocation before enabling use |
| Local model | Optional local inference | Verify a reachable approved model, timeouts and no paid fallback |
| Public research | Optional source requests | Review source rights, attribution, request limits and failures |
| Other catalog entries | Discovery only | Identify a supported adapter before showing connected status |

For Payhip, manual listing preparation requires no API key. For verification, configure KIRW_PAYHIP_API_KEY only through approved server secret management. For intake also require durable PostgreSQL, KIRW_OWNER_TOKEN and a random KIRW_PAYHIP_WEBHOOK_SECRET of at least 43 URL-safe characters. Keep KIRW_PAYHIP_INGESTION_ENABLED false until approved. Review [order safeguards](PHASE7-ORDERS.md) and [provider documentation](https://help.payhip.com/article/115-webhooks). Configure paid and refunded events only on the private HTTPS URL. Confirm replay handling, redacted infrastructure logs, capacity and reconciliation. Disable provider delivery before disconnecting and revoke credentials privately. Hosting changes can restart the app.
