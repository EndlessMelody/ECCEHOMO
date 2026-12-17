# ECCEHOMO · Kickstarter demo (internal)

Visual-novel demo runtime: React 19 + Astryx UI, pure TypeScript engine, XState session, IndexedDB saves, optional Fastify/SQLite completion events.

- Design: [docs/system-design.md](docs/system-design.md)
- Decisions: [docs/decisions/](docs/decisions/README.md)
- Versions: [docs/versions.md](docs/versions.md)

## Quick start (Windows, Node 24)
```powershell
npm ci
npx playwright install chromium webkit
npm run dev        # http://127.0.0.1:5173
npm run verify     # mock, lint, typecheck, unit tests, build
npm run e2e        # Playwright against vite preview
```

Mode B (with API): `Copy-Item .env.example .env`, then `npm run dev:all`.
