# Crown Ultra acceptance tracker

Use [test evidence](TEST_RESULTS.md) and [deployment history](DEPLOYMENT_HISTORY.md) separately. A test pass applies only to the environment named. The thirteen owner outcomes below require production evidence before release sign-off.

| Outcome | Status | Next acceptance check |
|---|---|---|
| Android and Windows access | Tested | Open on physical phone and PC, rotate, check keyboard and touch targets |
| Owner login | Tested | Verify private sign-in, expiry and sign-out on both devices |
| Module navigation | In progress | Walk every route and flag broken or illustrative destinations |
| Controls | In progress | Verify each control with permissions, empty data and failures |
| Create, edit and save | Tested | Confirm identical revisions in both sessions, then verify approved restart |
| Download products | Tested | Compare exact reviewed ZIP on both devices, inspect customer contents |
| Account connections | Blocked | Approve providers, verify scopes, sync, errors and disconnect |
| Prepare for sale | Tested | Review a sample listing, cover, rights and seller pack against actual marketplace requirements |
| Marketing | In progress | Verify content history, draft calendar and approval before sharing |
| Automations | In progress | Finish shared stop, history, retry and missed-run tests under host sleep |
| Business information | Blocked | Reconcile authorized event totals, refunds and currency with provider |
| Recovery | Blocked | Verify source backup, durable target and rollback using [recovery guide](RECOVERY_GUIDE.md) |
| Ultra graphics | Tested | Verify frame pacing, fallback and readability on real hardware |

Track dependencies in [known blockers](KNOWN_BLOCKERS.md). No complete production outcome is signed off for PR #81.
