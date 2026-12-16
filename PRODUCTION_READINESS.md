# Production decision

**Hold PR #81.** Current deployment, CI and real-device acceptance are distinct. Use the [tracker](MASTER_BUILD_PLAN.md) for device and business outcomes.

Before merging, recheck the current main and candidate SHA, green required checks, data protection, zero-cost lifetime and owner authorization for the exact rollout. Treat merge as deployment. Keep external writers off and schedules manual during approved validation. Follow the [recovery procedure](RECOVERY_GUIDE.md) before switching. Verify owner sign-in, inventory, reviewed ZIP and pause on both devices before reopening. If any comparison fails, stop and preserve all versions.
