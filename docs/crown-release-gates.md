# Crown Edition release gates

This change keeps the approved Crown layout and zero-cost policy. It modifies the local Product Factory retention and recovery path, not publishing, payments, credentials, or deployment configuration.

## Verified in isolation

- Owner-only Product Factory creation, review, and buyer ZIP retrieval; exact synthetic products and schedules survive an app process restart with PostgreSQL.
- The real export and CLI restore retain exact products and ZIP bytes in a different empty PostgreSQL schema. Restore pauses automation and refuses checksum mismatches, malformed runs, and nonempty destinations.
- The 20-run history retains Factory drafts when run history rolls over. If there are 20 protected runs, new runs fail before state changes; existing draft access, download and backup remain available. No older data already evicted by a previous release can be recovered without an earlier backup.
- The Factory tells the owner when storage is temporary or protected capacity is full.

## Before rollout

1. Download a private production backup using the owner interface and keep it offline. Do not share the token or the JSON in chat or commit either to GitHub.
2. Verify the effective Render database configuration, including linked groups. A free database exists, but it is not proven to serve Crown or to be a durable long-term option. Do not restart or switch the live app to test this.
3. Select a no-cost storage destination if one is needed and confirm its limits and lifespan. Exercise the proposed destination with synthetic data before any authorized transfer of real records.
4. Request separate, explicit approval for the exact merge and deployment. Render auto-deploys from main, so treat merging as a potential production rollout.
5. After approval, verify on a physical Android phone and Windows PC: same owner catalog, status, reviewed ZIP download and pause behavior. Any production writes, restarts or data migration must be individually within the approved rollout scope.

## Still separate

Permanent retention beyond 20 protected runs requires an owner-controlled archive or a tested storage expansion. Payhip account/payment verification and a real buyer checkout are separate from the local ZIP checks. Leave external actions disabled until explicitly authorized.

## On-demand work versus unattended schedules

Set `KIRW_AUTOMATION_MANUAL_ONLY=true` in an approved configuration to disable in-process background scheduling, discovery and enrichment. Owner-triggered Factory actions, explicit GO and pause still work. The default is unchanged. Saved schedules remain configured but will not execute automatically in manual mode. This is not a way to keep a free host or database awake.

When background mode is enabled, basic daily schedules can catch up once per saved schedule when the web process wakes, then return to the original daily cadence. The app does not replay every missed interval and cannot guarantee unattended starts while the host sleeps. Before advertising unattended scheduling, verify a suitable scheduler, missed-run handling and recovery separately.

The owner export covers automation and Factory state; it does not preserve the separate short-form Content jobs or legacy job and approval maps. Those stores need their own retention and recovery path.
