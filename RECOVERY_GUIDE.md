# Draft protection and recovery

1. Keep an early safety export and an independent final export. Preserve Content and legacy work separately. Never put real backups in CI, chat, logs or Git.
2. For a synthetic drill use the disposable PostgreSQL workflow. For an approved transfer stop all writers, including owner edits, listing handoffs, schedules and provider events. Pause alone is insufficient. Re-export and compare decoded source states before switching.
3. In an isolated private runtime, use the approved empty paused destination only. Follow [backup and recovery](BACKUP-RECOVERY.md). The restore command can initialize storage. Never point it at the source. Check the backup against independent trusted evidence since a checksum alone cannot authenticate a file.
4. From the candidate network path set KIRW_AUTOMATION_DATABASE_URL privately and set KIRW_EXPECT_DATABASE and KIRW_EXPECT_SCHEMA independently from the approved target. From repository root run the following comparison on the trusted export.

```sh
node phase-2-multi-agent-engine/server/check-restored-state.js /private/final.json
```

The check validates the checksum and schema, reads id 1 in a read-only transaction, verifies the database and actual schema, compares the full state with pause forced on and rolls back. A mismatch, timeout or missing row blocks release. Passing proves read access only. Verify synthetic writes and restart separately.

5. Keep the source accessible during cutover. Verify counts, drafts and exact approved archive before and after. On failure stop writes, keep all exports and protect any newer destination data. Revert only to an approved compatible build against the verified data source. Never restore over existing records or infer data loss from a healthy but empty dashboard.

## Before approving a restart

Use the standalone Crown-Backup-Check.html from public/backup on a trusted device. Open the file locally with a browser that supports Web Crypto. Select the exported JSON without sharing it. Compare the number of products against the expected inventory. Keep every copy if the count differs, including if it shows zero unexpectedly. A match only verifies basic structure and checksum. Preserve the original trusted file separately and rehearse restoration.

In the revised candidate, /backup/ accepts an existing owner session or an owner token. Its PostgreSQL export reads the current committed row in a read-only transaction, without initializing an empty table. A missing source returns an unavailable error. It does not switch the live app to persistent storage. The previous deployed version still uses its original export path.
