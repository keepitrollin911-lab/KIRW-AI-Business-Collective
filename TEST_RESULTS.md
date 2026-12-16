# Crown Ultra test evidence

Application commit f27f305b1515dd612d24440b7006ab9dc010f8f9 passed all five GitHub workflows. Results overlap across jobs and should not be added together.

| Check | Evidence |
|---|---|
| Local npm test and [Phase 3](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49748703664) | Local 167 passed, zero failures, four database skips |
| [PostgreSQL 16](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49748703672) | 84 passed, zero failures or skips. Includes all four skipped local cases |
| [Crown Chromium](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49748703700) | Passed. Secure fixture login, local GO and pause, navigation, review, download, invalid edit feedback, revision saved and reopened, logout, capacity, motion and profile controls |
| [Earlier graphics](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49748703689) and [Credit regression](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49748703661) | Both passed |

Synthetic restart testing compared exact products, schedule and buyer archive in a fresh application process. Recovery rejected bad checksums, malformed runs and nonempty targets. A paused target matched the source by read-only SQL. Memory-only lost its fixture after restart as expected.

The comparison archive uses [PR #79](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49346919166) and [initial Ultra candidate](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49748214755) captures. Chromium viewports were 740×360, 915×412, 1440×900 and 412×915. The candidate adds 3840×2160. Hardware acceleration, frame rates, physical Android and Windows, provider delivery, live owner login and live restore remain unverified.

## Owner operations

Commit f508fb422fc6465fef2bc31afe429e472cb49613 passed all five GitHub workflows. Local npm tests passed 173 with four database skips. The [isolated PostgreSQL job](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49838347858) passed 89 with zero skips. The [browser job](https://github.com/keepitrollin911-lab/KIRW-AI-Business-Collective/actions/runs/49838347810) exercised portrait sign-in, resume, local generation, schedule creation, editing, disabling, reload, removal, pause and logout. These are synthetic browser tests. No real owner account, provider or live catalog was used.
