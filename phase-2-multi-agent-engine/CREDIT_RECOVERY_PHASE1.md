# KIRW Credit Command Center — Phase 1

This additive module is mounted beside the existing Phase 2 multi-agent engine. It does not replace the existing /api/run, /api/jobs, /api/agents, or approval routes.

## Features
- Responsive Android/desktop dashboard at /credit
- Master GO action creates an idempotent, persistent guided recovery checklist
- PostgreSQL-backed cases, tasks, approvals, documents, and audit events
- AES-256-GCM application-layer encryption for uploaded PDFs/JPGs/PNGs
- Owner access token; token is held in browser session storage only
- Manual review gates; no bureau, creditor, email, or CFPB submission integration

## Required hosting configuration

Set these variables in Render. Do not commit them to GitHub or paste them into chat.

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection string |
| DATABASE_SSL | Set to true only when your provider requires TLS |
| KIRW_ADMIN_TOKEN | Random secret, at least 32 characters |
| KIRW_DOCUMENT_ENCRYPTION_KEY | Base64-encoded 32-byte key |

Generate secrets on a trusted computer:
- openssl rand -hex 32 (KIRW_ADMIN_TOKEN)
- openssl rand -base64 32 (KIRW_DOCUMENT_ENCRYPTION_KEY)

Keep a secure offline backup of the encryption key. If the key is lost, encrypted documents cannot be recovered.

Use managed PostgreSQL with backups and a retention policy suitable for sensitive personal records. A temporary/free database that expires or lacks backups is for synthetic testing only; do not upload real identity documents or credit reports to it.

## Configure Render
1. Create or select managed PostgreSQL with backups. Prefer a private connection in the same region as the web service.
2. Open kirw-ai-business-collective-phase-2 → Environment.
3. Add DATABASE_URL, KIRW_ADMIN_TOKEN, and KIRW_DOCUMENT_ENCRYPTION_KEY. Add DATABASE_SSL=true only if required by your provider.
4. Save and deploy. Existing OPENAI_API_KEY is not changed by this module.
5. Visit /api/credit/health. All readiness fields must be true.
6. Visit /credit and sign in with the admin token.

## API
- GET /api/credit/health — readiness flags only
- POST /api/credit/session — validate owner token
- GET/POST /api/credit/cases — list/create cases
- POST /api/credit/cases/:caseId/go — create guided checklist (supports requestKey)
- GET /api/credit/cases/:caseId/tasks — list tasks
- PATCH /api/credit/tasks/:taskId — update task status
- POST /api/credit/tasks/:taskId/approval — record owner decision
- GET /api/credit/cases/:caseId/documents — list encrypted document metadata
- POST /api/credit/cases/:caseId/documents — upload encrypted PDF/JPG/PNG (5 MB max)
- GET /api/credit/documents/:documentId/download — authenticated download
- GET /api/credit/cases/:caseId/approvals — approval history
- GET /api/credit/cases/:caseId/audit — audit history

All API routes except health and session require the bearer token. Database-backed routes fail closed if PostgreSQL is not configured. Document upload fails closed if the encryption key is missing.

## Safety and scope
- GO creates tasks only. It does not run credit-bureau searches or submit disputes.
- Documents are encrypted before storage and are not sent to an AI provider in Phase 1.
- Do not put full SSNs, account numbers, passwords, or unnecessary identifiers in case titles or notes.
- The app does not sign legal declarations, contact creditors, send letters, submit CFPB complaints, or change account security.
- An approval record documents the owner's review; it is not an electronic signature or a transmission.
- This Phase 1 module is a personal owner workspace, not a consumer-facing credit-repair service or legal advice product.

## Local checks
Run npm install, npm test, then npm start. Open http://localhost:3000/credit. Set required environment variables before testing database-backed features.
