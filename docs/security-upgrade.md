# Next.js security update — Phase 3

The baseline app used Next.js `16.4.3`. The [official November 2026 security release](https://nextjs.org/blog/november-2026-security-release) describes seven issues affecting that version: cross-tenant cache disclosure when combining `unstable_cache` and `use cache` (high), cross-root disclosure in nested `use cache`, cross-user cache disclosure through binary cache arguments, shared shell cache poisoning, cross-client response injection through stale compressed response framing, Edge-route cookie header exposure, and an SVG image-optimization rejection bypass (the remaining six moderate). The affected 16.x ranges vary by issue but all include `16.4.3` and end at `16.4.4`. The first patched 16.x release is `16.4.5`; this checkout uses the later same-line patch `16.4.6`.

Only `next` and matching `eslint-config-next` were upgraded to `16.4.6`. React remains `19.2.3`, and Solana Kit remains `6.10.0`. `npm audit --audit-level=low` reported zero vulnerabilities after the change. TypeScript, lint, production build, Playwright and seven Rust tests passed. The current app does not use Cache Components, Edge route cookie setters, or remote image optimization; upgrading still removes vulnerable framework code and future exposure.

Local pre-upgrade Git checkpoint: `9d62472`. No remote push or Rust redeployment was performed.
