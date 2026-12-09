# KIRW Matrix Collective — visual system v1
## Direction
Three concept boards: Matrix Prime (green circular command core), Quantum Operations (cyan analytical bridge), Enterprise Nexus (restrained gold financial emphasis). Implementation combines Prime's core, Quantum's data pathways and Nexus's panel discipline. No humans or scenery in the actual UI. Preview at /matrix-next/; production dashboard / unchanged.
## Tokens
See design.css :root for all ten exact brand colors, typography families and 8px spacing unit. Orbitron display, Rajdhani controls, Inter body, JetBrains Mono metrics. Google Fonts free CDN with system fallbacks; no secrets passed to fonts. For offline or private deployments self-host licensed font assets. Theme changes accent only, not severity semantics.
## Components
.panel holographic surface; .metrics KPI row; .node interactive division; .core central rings; .go confirmed execution; .meter actual bounded counters; .cohort-chart labeled per-currency revenue cohort bars; .special-grid role buttons; .detail-card dialog rows; .dock navigation; .module-grid module panels; .toast status; .danger emergency pause; native dialog and select. Empty states use text and em dash for unavailable values. No fake percentages or agent activity.
## Navigation
Desktop: header commands and modes, metrics, left system/workforce/queue/security, center network, right activity/revenue/optimization/roles, lower operations/integrations/read-only terminal/alerts, dock and legacy links. Mobile: center first, stacked panels and horizontal bottom dock. Ctrl/Cmd+K opens module search; search never executes commands.
## Motion
Core rings 24s/35s, GO pulse 4s, circuit traces 4s (decorative, not actual packets), meters 400ms. Reduced motion OS preference, user switch, stealth and performance mode disable animations. Performance removes core/card shadows. Polling 30 seconds only when visible. No live task-progress API; show unknown. 
## Safety
Same-origin owner session, existing bearer handshake, X-KIRW-Session for mutations, existing Master GO confirmation, no external writes or charges. Emergency pause uses existing pause endpoint and stops future dispatch only, cannot abort in-flight work. Resume invokes existing confirmed Master GO and may create new local drafts. No secret storage; localStorage visual preferences only. No service worker or offline caching of private data. Manifest is an initial PWA compatibility layer, installability not guaranteed.
## Accessibility target
WCAG 2.2 AA target, not certified. Native controls, textual states, keyboard skip link, focus ring, native modal, 44px minimum for main controls, labeled charts, motion preference. Test 320/360/412/768/1366/1920 widths, 200% zoom, keyboard focus order and dialog restore, Android TalkBack/Windows Narrator, contrast in all modes, slow/offline requests, long names and live owner authorization. Verify no overlapping nodes on small screens before replacing root.
## Acceptance gates
Run CI and manual device/browser review. Verify owner login/logout, Master GO confirms, pause, division toggle/run, all old module links, no fake statuses, no paid APIs, existing production routes. Per-role timeline, measured revenue attribution, in-flight cancellation, true telemetry and full installability remain backend/device-dependent. Do not promote preview until reviewed.
