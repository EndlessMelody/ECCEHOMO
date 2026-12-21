---
name: eh-cache
description: >-
  Plan and review ECCEHOMO caching and content versioning across the browser HTTP cache, CDN or shared caches, the Cache API, in-memory state and durable saves. Use when a deploy may serve a stale index.html, an old graph or a missing hashed chunk, when choosing Cache-Control, ETag or immutable per resource, when a save restored after a deploy shows graph-mismatch, or when someone proposes a service worker or offline mode. Produces a caching matrix (resource, owner, key, lifetime, validator, update, eviction, rollback, private), an invalidation plan and cold or warm network traces. Not for changing the SaveV1 schema or IndexedDB migrations (use eh-persistence), frame time or bundle speed (use eh-performance), or API route design (use eh-backend). Tieng Viet - ngan ban deploy moi doc nham graph cu tu cache, header cache cho index.html va asset.
---

# eh-cache · HTTP cache and content versioning

Advisory procedure. It never grants write permission, never deploys, and never adds a service worker.

## When to use
- A release could leave players on a mixed version: old `index.html`, new chunks, or the reverse.
- You must choose or review `Cache-Control`, `ETag`/`Last-Modified`, `immutable`, CDN rules or purge steps.
- A restore after a content change shows "Bản lưu thuộc nội dung khác của trò chơi." (`graph-mismatch`).
- Someone proposes Cache API use, offline play or a PWA (decision D-06 is open; Core must ACCEPT a proposal first).
- You need cold/warm network evidence of what was cached, revalidated (304) or refetched.

## Do not use
- Change `SaveV1`, add IndexedDB stores, write migrations or graph mapping tables → **eh-persistence**.
- Bundle size, chunk splitting for speed, frame time, WebGL cost → **eh-performance**.
- Fastify routes, validation, telemetry payloads → **eh-backend** (this skill only supplies their cache headers).
- Visual regression or e2e suite design in general → **eh-verification**.
- A variable or file merely named `cache` (font cache, shader cache, memo) with no version or HTTP question.

## Prerequisite checks
1. `package.json` → `vite` is `8.4.4`. Vite docs online were v8.4.2 on 2026-12-18; re-check if the minor changes.
2. `src/main.tsx:11` still imports the graph with `?raw` (graph is inside the entry chunk). If the graph moves to a fetched URL, open [rationale DR-cache-02](references/rationale.md) first: the matrix changes.
3. No `public/` folder, no `sw.js`, no `serviceWorker.register` (run the script below, check C4).
4. `server/` does not exist yet; `/api` rows are DESIGN (§14, §16). Say so in the output.
5. Mock baseline hash `2f612627…d7981` (CLAUDE.md). If it moved, stop and route to eh-verification: determinism broke.

## Inputs and outputs
- **Inputs**: the deploy target's header configuration (if any), `dist/` file list, `docs/system-design.md` §10, §13, §16, the change under review.
- **Outputs**: (1) caching matrix ([starter](assets/caching-matrix-starter.md), [filled ECCEHOMO example](assets/caching-matrix-eccehomo.md)); (2) invalidation plan; (3) cold and warm trace tables per [trace procedure](references/trace-procedure.md), each cell labelled OBSERVATION or UNKNOWN; (4) decision records for any change, in the shared format.

## Procedure
1. **Inventory layers, not files.** For each resource list every layer that can hold it: browser HTTP cache (private), CDN/proxy (shared), Cache API (only with a worker or explicit script), memory (JS module state), durable storage (IndexedDB saves, localStorage preferences and read history). Durable saves are not a cache: they are never evicted by policy and never revalidated.
2. **Classify the URL.** Hashed (`assets/<name>-<8 chars>.<ext>`) → may be `immutable`. Unhashed (`/`, `/index.html`) → must revalidate. Personal or per-user (`/api/*`, exported save files) → never in a shared layer.
3. **Fill one matrix row per resource** with owner, cache key, lifetime/`Cache-Control`, validator, update path, eviction, rollback, private?. Empty cells are not allowed; write UNKNOWN plus what would establish it.
4. **Check version coupling.** Trace which identifier each layer carries: chunk hash (URL), `graphHash` (SHA-256 of graph text, `src/app/createSession.ts:49`), `contentVersion` (`mock-<seed>`, `createSession.ts:152`), `buildId` (`VITE_BUILD_ID` or `dev`, `src/main.tsx:31`). Branch:
   - graph is bundled (today) → HTML↔graph cannot diverge; the risks are stale HTML → missing chunk, and old saves vs new graph.
   - graph fetched separately (future) → require a content-hashed graph URL referenced from the hashed entry; never a fixed `/graph.json` with long max-age. STOP and write a proposal if someone wants a fixed URL.
5. **Prove restore cannot be silently corrupted.** Confirm `decodeRecord` and `decodePortable` compare `graphHash` (`src/storage/codec.ts:66`, `:99`) and that the slot stays `invalid`, not deleted (`src/storage/selectors.ts:46`). Any remapping across graphs needs a Core-approved mapping table (§10 Load) → eh-persistence.
6. **Check non-save durable state keyed by content.** Read history is keyed by node id only (`src/contracts/preferences.ts:17-22`), not by `contentVersion/textHash` as §10 asks. Flag it when content changes text under stable ids (see worked example, scenario B).
7. **Write the invalidation plan**: what changes URL (hash), what is revalidated (HTML), what is purged (CDN HTML only), what is never purged (old `assets/` kept for at least one release window), and what the player sees.
8. **Service worker gate.** If the change adds a worker, Cache API precache or `vite-plugin-pwa`: STOP. Report that D-06 is undecided and a proposal (`docs/templates/Proposal.md`) must be ACCEPTed by Core. Do not draft worker code.
9. **Trace.** Run the cold/warm procedure against a production-like host, not `vite preview` (preview sends `no-cache` on every asset, OBSERVATION below). Record cache status per request. Mark what you could not measure.
10. **Record decisions** with the template in [decision-record](../../../docs/skills/shared/decision-record.md). Header or host changes are Core actions; you only propose.

Fallback: if no host configuration exists, deliver the matrix with `Cache-Control` as PROPOSAL values and every live measurement as UNKNOWN.

## Repository anchors
- `src/main.tsx:11` `graphText` via `?raw`; `:31` `buildId` from `VITE_BUILD_ID`.
- `src/app/createSession.ts:49` `graphHash = sha256Hex(text)`; `:152` default `meta` (`contentVersion: mock-<seed>`).
- `src/storage/codec.ts:56-70` `decodeRecord` (`graph-mismatch` at `:66`); `:83-101` `decodePortable` (`:99`).
- `src/storage/selectors.ts:28-52` `readSlots` keeps mismatched rows as `invalid` with `raw`.
- `src/app/persistence.ts:62` message for `graph-mismatch`; `:352` `exportRaw` (download the kept row).
- `src/stage/cathedral/CathedralEnvironment.tsx:6` lazy `CathedralCanvas` chunk; `:8-13` error boundary → SVG fallback.
- `src/contracts/save.ts:42-50` `SaveBody{buildId, contentVersion, graphHash}`.
- `src/contracts/preferences.ts:7,17` localStorage keys `eccehomo.preferences`, `eccehomo.read`.
- `vite.config.ts:9` `/api` proxy; `:11` `build` has no `manifest`.
- `scripts/mock.mjs:62-65` graph bytes and hash; `docs/system-design.md` §10 (Load), §13, §16 (Vận hành).

## Verification
- `node .claude/skills/eh-cache/scripts/audit-dist.mjs dist` → expect `PASS C1..C4`, exit 0 (checked 2026-12-18 on the 17:03 build).
- With a host policy: `node .claude/skills/eh-cache/scripts/audit-dist.mjs dist --policy <policy.json>` → P1..P4 PASS. A policy that sends `no-cache` on `/assets/*` fails P2 (that is `vite preview` today).
- `node --test .claude/skills/eh-cache/scripts/audit-dist.test.mjs` → 5 pass, 0 fail.
- `npx vitest run src/storage/codec.test.ts` (Core or implementer) → the `another graph` case yields `graph-mismatch`.
- Review: every matrix row has all nine columns; no `/api` or save row is `public`; no row cites a worker.

## Rollback
Rollback is a release-pointer switch to the previous `index.html` with its `assets/` still on the host (§16). Never purge old hashed assets on rollback. Never downgrade IndexedDB in place (§13.6). Saves written by the newer graph remain `invalid` under the old graph and are offered for download, not overwritten.

## Related skills
eh-persistence (save schema, mapping tables, quota) · eh-backend (`/api` headers in Fastify) · eh-performance (cold/warm timings; peer R14) · eh-verification (Playwright evidence) · eh-runtime (restore replay).

## References
- [references/rationale.md](references/rationale.md) — decision records DR-cache-01..05, rejected second design. Open when choosing headers or a graph URL scheme.
- [references/worked-example.md](references/worked-example.md) — mixed-version deploy, read-history drift, when not to cache. Open when a mismatch is reported.
- [references/trace-procedure.md](references/trace-procedure.md) — cold and warm trace steps and the record format.
- [references/review-rubric.md](references/review-rubric.md) — pass/fail checklist for reviewers.
- [references/sources.md](references/sources.md) — R13-S01..S10.
