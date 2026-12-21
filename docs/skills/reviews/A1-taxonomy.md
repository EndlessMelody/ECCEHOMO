---
type: review
role: A1 Taxonomy editor
date: 2026-12-18
checkout: feat/p-005-living-cathedral @ 7169d9c (+ uncommitted Glass UI/Psyche WIP)
status: proposal (one owner per rule; no edits outside this file)
---

# A1 · Taxonomy, boundaries and routing ownership for `eh-*`

Inputs read: `docs/skills/shared/project-facts.md`, `docs/skills/research/topics-kit.md` (R01–R15), `docs/skills/research/master-prompt-kit.md` §F, `CLAUDE.md`, `C:\Users\phanp\.claude\skills\` (names/descriptions only), `docs/skills/manifest.json` (head only).
Labels: FACT (observed), PROPOSAL (my rule), UNKNOWN.

## 1. Inventory

### 1.1 Repository
- FACT · No `.claude/skills/` directory exists (`.claude/` holds only `hooks/`, `launch.json`, `settings.json`). No `.agents/` directory. No existing `eh-*` names, so no name collision inside the repo.
- FACT · `docs/skills/` holds `manifest.json`, `research/`, `reviews/` (empty before this file) and `shared/` (`project-facts.md`, `decision-record.md`).
- Note · The master prompt targets Codex (`.agents/skills`, `AGENTS.md`, `openai.yaml`). This repo runs Claude Code: the equivalent discovery root is `.claude/skills/eh-*/SKILL.md`, and routing guidance belongs in `CLAUDE.md` (Core-owned; deliver as a patch). Do not create `.agents/` or `openai.yaml` unless the Director decides on dual-client support.

### 1.2 User-level (`C:\Users\phanp\.claude\skills\`)
- `find-skills` (symlink → `~/.agents/skills/find-skills`): discovers/installs third-party skills. **Conflict with governance**: installs need Core. Boundary: never invoked by eh-* routing; if a request says "find a skill for X" inside this repo, answer from the eh-* catalog first and do not install.
- `synced/…/`: artifact-emulator, brand-guidelines, built-in-browser, chrome-browser, computer-use, deep-research, docs, docx, google-workspace, import-memory, morning, pdf, pptx, skill-creator, theme-factory, web-artifacts-builder, xlsx. Relevant overlaps: `deep-research` (R05/R06 source work), `skill-creator` (authoring the library itself, not a routing target), `brand-guidelines`/`theme-factory` (Anthropic look — must never restyle ECCEHOMO; art direction is P-004/P-005).

### 1.3 Plugin skills and collision map (PROPOSAL boundary rules)
General rule: **inside this repo, an eh-* skill is primary whenever the intent touches ECCEHOMO code, content or invariants; a generic skill may be loaded as a supporting checklist, never as owner, and never overrides eh-* stop conditions or `CLAUDE.md`.**

| eh-* skill | Colliding generic skills | Boundary rule |
|---|---|---|
| eh-story | design:ux-copy, design-skills:ux-writing, brand-voice:* | eh-story owns in-fiction prose (lines, beats, voice). ux-copy/ux-writing own interface microcopy only (buttons, errors). brand-voice never applies to narrative. |
| eh-continuity | (none generic) engineering:debug for "contradiction" bugs | eh-continuity owns canon/knowledge contradictions across routes; debug only if the contradiction is a code defect in guards. |
| eh-psyche | dataviz (meters, stat tiles) | eh-psyche owns stat/item semantics and transitions; dataviz may advise only on a meter's visual encoding, as support to eh-vn-ui. |
| eh-game-theory | data:statistical-analysis, product-management:metrics-review | eh-game-theory owns choice incentive/dominance analysis; stats skills only for real telemetry data (which is off by default). |
| eh-theology | deep-research (user + anthropic-skills) | eh-theology owns tradition/passage/motif judgments; deep-research may be a supporting retrieval procedure, subject to "never paste private game details into public queries". |
| eh-existential | deep-research, product-management:brainstorm | eh-existential owns argument maps tied to scenes; brainstorm never substitutes for locating primary works. |
| eh-vn-ui | frontend-design:frontend-design, design:design-critique, design-skills:design-critique, design-skills:interaction-design, design-skills:design-systems, design:design-system, design-skills:design-elevation, theme-factory, dataviz | eh-vn-ui owns Lobby/dialogue/HUD/rail/glass hierarchy and states under P-004/P-005 direction. frontend-design/design-elevation/theme-factory must not set a new aesthetic (they propose "distinctive" directions; art direction is Core's). Critique/interaction skills = supporting heuristics checklist only. |
| eh-a11y-i18n | design:accessibility-review, design-skills:accessibility-audit, design:ux-copy, design-skills:ux-writing | eh-a11y-i18n owns Vietnamese grapheme reveal, focus order/restoration, reduced motion, 360×800 reflow and live-region dedup. The two generic audits are WCAG checklists — prefer eh-* in this repo; may use one (not both) as a supporting checklist. |
| eh-runtime | engineering:debug, engineering:architecture, engineering:system-design | eh-runtime owns reduce/command/stamp/timing invariants. debug = generic method only. architecture/system-design are not for engine changes (§5 boundaries already decided); ADR authoring needs Core. |
| eh-media | (none direct) dataviz no; frontend-design no | eh-media owns cue lifetimes, epochs, null-media settling, captions. |
| eh-backend | engineering:system-design, engineering:architecture, engineering:deploy-checklist, security-review | eh-backend owns Fastify contract under §14 (server/ is DESIGN only). system-design/architecture may support only an ACCEPTed proposal; deploy-checklist is out of scope (Claude never deploys). security-review may support for auth/log-leak checks. |
| eh-persistence | data:sql-queries, data:write-query, engineering:system-design | eh-persistence owns SaveV1, IndexedDB/SQLite integrity and migrations; SQL skills are warehouse-oriented — support only for query syntax. |
| eh-cache | engineering:deploy-checklist, Vercel connector | eh-cache owns HTTP/Cache API/version policy; no SW/PWA without ACCEPT; never operate Vercel/CDN tools. |
| eh-performance | engineering:debug, dataviz (for frame-time charts) | eh-performance owns profiling protocol and R3F/WebGL cleanup; dataviz only to chart its samples. |
| eh-verification | engineering:testing-strategy, engineering:code-review, code-review, simplify, run, security-review, eval-builder | eh-verification owns ECCEHOMO evidence rules (seed/graphHash/buildId, matched captures, "screenshot ≠ no traffic"). testing-strategy may support plan shape; code-review/simplify are separate on-demand reviews, never auto-chained; `run` may launch the app as a supporting step. |
| (library itself) | skill-creator, find-skills, engineering:documentation | Authoring/maintaining eh-* skills uses skill-creator as a procedure; not a routing target for gameplay intents. find-skills never runs here without Core. |

## 2. Boundary statements (one in, one out)

| Skill | IN | OUT |
|---|---|---|
| eh-story | Drafting or rewriting in-fiction scenes, beats, dialogue voice or subtext (e.g. "Viết cảnh Eliora che giấu một ký ức"). | Mechanical edits to existing text (line breaks, typos, wrapping) or UI microcopy → eh-a11y-i18n / eh-vn-ui. |
| eh-continuity | Checking what each route establishes, who knows what, and whether shared/merged lines stay true on every path. | Storage/transaction correctness of saved state → eh-persistence. |
| eh-psyche | Defining or changing stats (fides/voluntas/memoria, PROTOTYPE), items (brass-key), their transitions, bounds and restore invariants. | Doctrinal or philosophical meaning of memory/faith → eh-theology / eh-existential. |
| eh-game-theory | Analysing incentives, dominance, information and replay-optimizer exploits in choices. | Presentation of a choice (button style, layout) → eh-vn-ui. |
| eh-theology | Scripture, tradition, ritual, religious symbolism and the risk of misrepresenting them in content. | Visual tint/material/shader of religious-looking assets → eh-vn-ui / eh-performance. |
| eh-existential | Freedom, responsibility, bad faith, commitment, absurd — argued from primary works and translated into scene action/cost. | Input/shortcut/runtime behaviour, even if a variable is named `freedom` → owning engineering skill. |
| eh-vn-ui | Visual hierarchy, interaction states, icon disclosure, HUD/rail/nameplate/dialogue layout, glass surfaces, command mapping of presses. | Storage semantics behind a button (save isolation, revision) → eh-persistence. |
| eh-a11y-i18n | Vietnamese grapheme/diacritic correctness, text reveal, line breaking, focus, contrast, reflow, reduced motion, screen-reader names. | Authoring new Vietnamese prose → eh-story. |
| eh-runtime | Commands, stamps, reduce/effects, auto/skip/reveal timing, pause/resume, replay, stale-input rejection. | Authoring the content of a choice → eh-story (+ eh-continuity). |
| eh-media | Stage/voice/video/BGM cue lifetimes, epochs, cancellation, null-asset settling, captions sync. | Server/database tuning → eh-backend / eh-persistence. |
| eh-backend | Fastify API contracts, validation, idempotency, error catalogue, limits, logs (DESIGN only; new endpoints are proposals for Core). | UI polish of any save/sync control → eh-vn-ui. |
| eh-persistence | SaveV1 shape/versioning, IndexedDB stores/transactions, SQLite schema/keys/WAL, migrations, concurrent writers, recovery. | Fonts/assets/HTTP freshness → eh-cache / eh-performance. |
| eh-cache | HTTP cache, CDN, Cache API, hashed chunks, graph/HTML version skew, invalidation and rollback. | Changing the save schema → eh-persistence. |
| eh-performance | Measuring and reducing CPU/GPU/React/shader/blur cost, draw calls, memory, listener leaks, quality tiers. | Symbolic interpretation of visuals → eh-theology. |
| eh-verification | Designing/running regression scenarios, deterministic fixtures, evidence manifests, false-positive challenges. | Creative tasks with no testable artifact (titles, poems) → no eh-* skill. |

## 3. Bilingual synonym table

Columns: EN cues · VI (diacritics) · VI (no diacritics). Matching should NFC-normalize, case-fold and strip diacritics (đ→d) before comparing; keep both forms in routing data.

| Skill | EN cues | VI | VI no-accent |
|---|---|---|---|
| eh-story | scene draft, beat, monologue, dialogue voice, subtext, rewrite line (prose), character voice | viết cảnh, độc thoại, lời thoại, giọng nhân vật, ẩn ý, nhịp truyện, viết lại thoại | viet canh, doc thoai, loi thoai, giong nhan vat, an y, nhip truyen, viet lai thoai |
| eh-continuity | contradiction, canon, branch merge, join, knowledge matrix, ledger, plot hole | mâu thuẫn, nhánh nhập lại, hợp nhánh, ai biết gì, sổ sự kiện, lỗ hổng cốt truyện | mau thuan, nhanh nhap lai, hop nhanh, ai biet gi, so su kien, lo hong cot truyen |
| eh-psyche | stat, meter value, inventory, item state, fides/voluntas/memoria, held/left/spent | chỉ số, túi đồ, vật phẩm, cập nhật Memoria, giữ/bỏ/dùng chìa | chi so, tui do, vat pham, cap nhat memoria, giu/bo/dung chia |
| eh-game-theory | dominant strategy, incentive, payoff, information set, optimizer, exploit | chiến thuật thống trị, động cơ, lợi ích, thông tin, khai thác | chien thuat thong tri, dong co, loi ich, thong tin, khai thac |
| eh-theology | scripture, John 19, Ecce Homo, doctrine, liturgy, sin, guilt, sacrament, Nostra Aetate | Kinh Thánh, giáo lý, phụng vụ, tội lỗi, mặc cảm, bí tích, Phúc Âm Gioan | kinh thanh, giao ly, phung vu, toi loi, mac cam, bi tich, phuc am gioan |
| eh-existential | freedom, bad faith, authenticity, absurd, Kierkegaard, Sartre, Camus, Beauvoir, responsibility (philosophical) | tự do, ngụy tín, chân thực, phi lý, trách nhiệm, vâng phục, dấn thân | tu do, nguy tin, chan thuc, phi ly, trach nhiem, vang phuc, dan than |
| eh-vn-ui | Lobby, title screen, HUD, rail, nameplate, icon label, hierarchy, CTA, hover/pressed, glass panel | sảnh, màn hình chính, phân cấp, icon hiện tên, nút, trạng thái bấm, bảng kính | sanh, man hinh chinh, phan cap, icon hien ten, nut, trang thai bam, bang kinh |
| eh-a11y-i18n | diacritics, grapheme, typewriter reveal, focus, zoom 200%, screen reader, contrast, reduced motion, line break | dấu tiếng Việt, vỡ dấu, chạy chữ, xuống dòng, tiêu điểm, độ tương phản, giảm chuyển động | dau tieng viet, vo dau, chay chu, xuong dong, tieu diem, do tuong phan, giam chuyen dong |
| eh-runtime | auto, skip, advance, reveal, stamp, epoch, reducer, command, stale input, replay, pause/resume | tự động, bỏ qua, tiếp tục, nhảy choice, lệnh, phát lại, tạm dừng | tu dong, bo qua, tiep tuc, nhay choice, lenh, phat lai, tam dung |
| eh-media | voice, BGM, video, cue, caption, stage, crossfade, null asset | giọng đọc, nhạc nền, phụ đề, video chưa kết thúc, âm thanh phát lại | giong doc, nhac nen, phu de, video chua ket thuc, am thanh phat lai |
| eh-backend | endpoint, API, Fastify, route handler, idempotent, 409, rate limit, server log | điểm cuối, máy chủ, đồng bộ (server), kiểm tra revision | diem cuoi, may chu, dong bo, kiem tra revision |
| eh-persistence | IndexedDB, SQLite, migration, schema version, transaction, foreign key, quota, two tabs, backup | di chuyển dữ liệu, save cũ, ghi đồng thời, hai tab, khóa ngoại, giao dịch | di chuyen du lieu, save cu, ghi dong thoi, hai tab, khoa ngoai, giao dich |
| eh-cache | stale deploy, Cache-Control, ETag, CDN, hashed chunk, invalidate, version skew | bộ nhớ đệm, bản deploy mới, đọc nhầm bản cũ, làm mới cache | bo nho dem, ban deploy moi, doc nham ban cu, lam moi cache |
| eh-performance | FPS, frame time, draw call, jank, GPU, shader compile, memory leak, profile (perf) | giật, khung hình, giảm draw call, tốn GPU, rò rỉ bộ nhớ | giat, khung hinh, giam draw call, ton gpu, ro ri bo nho |
| eh-verification | regression, e2e, Playwright, evidence, reproduce, fixture, screenshot proof | kiểm tra hồi quy, bằng chứng, tái hiện lỗi, chụp màn hình | kiem tra hoi quy, bang chung, tai hien loi, chup man hinh |

### 3.1 False friends (must NOT trigger alone)

| Keyword (EN / VI / no-accent) | Counts for … only with this added context |
|---|---|
| faith / đức tin / duc tin | eh-psyche if changing `fides` value/transition; eh-vn-ui if recoloring/laying out its meter; eh-theology only if the meaning of faith in a tradition or scene argument is in scope. Identifier `faithColor` alone → owning code skill, never theology. |
| key / chìa khóa / chia khoa | eh-psyche for brass-key state (held/left/spent); eh-continuity if a later line asserts possession; eh-persistence for DB primary/foreign keys, IndexedDB keyPath; eh-vn-ui/eh-runtime for keyboard keys/shortcuts; eh-cache for cache keys. "Key" as symbol of St Peter → eh-theology. |
| save / lưu / luu | eh-persistence for SaveV1/slots/transactions; eh-vn-ui for the save button/dialog look; eh-backend only for a proposed sync endpoint; "lưu ý" (note) / "save time" → none. |
| scene / cảnh / canh | eh-story for writing a scene; eh-performance/eh-vn-ui for the Three.js `scene`/canvas; eh-media for stage composition cues. |
| glass / kính / kinh | eh-vn-ui for Glass UI surfaces (`kit/glass.module.css`); eh-performance for blur/backdrop-filter or WebGL glass cost; eh-theology only for stained-glass iconography meaning. Note "Kinh" (no-accent) also = prayer/scripture (Kinh Thánh) — require "Thánh/thanh" or a prayer name. |
| belief / niềm tin / niem tin | eh-continuity for character knowledge/belief vs world truth; eh-game-theory for players' beliefs in an information set; eh-existential/eh-theology only for religious or philosophical belief as argument. |
| cache | eh-cache for HTTP/CDN/Cache API; eh-performance for in-memory/GPU/font caches; eh-persistence if "cache" means durable IndexedDB data. |
| confession / xưng tội / xung toi | eh-story for writing it; eh-continuity if it merges routes; eh-theology for sacramental accuracy; a mere line-break/typo fix → eh-a11y-i18n only. |
| choice / lựa chọn / lua chon | eh-story (writing options), eh-continuity (consequences across routes), eh-game-theory (incentives), eh-runtime (CHOOSE command, auto stop), eh-vn-ui (button). Pick by verb: write/analyse/fix behaviour/style. |
| memory / ký ức / ky uc | eh-psyche for `memoria` stat or `chapel` memory item; eh-story for a remembered scene; eh-performance for RAM/GPU memory; eh-theology for Augustinian memoria. |
| render | eh-performance for render cost/loop; eh-vn-ui for React rendering of a component's look; eh-media for stage presentation timing. Never alone. |
| profile | eh-performance for profiling; eh-persistence for the IndexedDB `profile` store; eh-game-theory for preference profiles; eh-vn-ui for a player profile screen. |

## 4. Intent ownership (one primary, minimal support)

| # | Intent | Primary | Support | Reason |
|---|---|---|---|---|
| 1 | Recolor the faith meter | eh-vn-ui | — | Visual only; `faithColor` is not theology (§F). |
| 2 | Rewrite a confession that merges two routes | eh-story | eh-continuity, eh-theology | Prose + join truth + ritual accuracy; add eh-existential only if a freedom/responsibility argument is in scope (§F). |
| 3 | Fix a stale graph after deployment | eh-cache | eh-persistence (if save compatibility at risk); eh-backend (if server headers change) | §F verbatim. |
| 4 | Apply a key to a choice | eh-psyche | eh-continuity + eh-runtime (when decisions/effects change); eh-persistence (when restores change) | §F verbatim. |
| 5 | Optimize Lobby glass while preserving keyboard interaction | eh-performance | eh-vn-ui, eh-a11y-i18n | §F verbatim. |
| 6 | Adjust a foreign key in a save-sync table | eh-persistence | (eh-backend only if the endpoint contract changes) | §F: not inventory, not theology; sync itself is a proposal for Core. |
| 7 | Fix the line break in an existing confession | eh-a11y-i18n | — | Mechanical text layout; R01 route-out. |
| 8 | Rename variable `faithColor` | owning code skill of the file (eh-vn-ui for `src/ui/**`) | eh-verification | Refactor, no semantics. |
| 9 | Viết cảnh Eliora che giấu một ký ức | eh-story | eh-continuity | Eliora is PROTOTYPE; continuity checks what she may know. |
| 10 | Dùng chìa khóa mở ký ức, cập nhật Memoria | eh-psyche | eh-continuity, eh-runtime | Item/stat transition with effects. |
| 11 | Find a dominant strategy in the betrayal branch | eh-game-theory | eh-psyche | Payoffs depend on stat/item consequences. |
| 12 | Compare guilt vs responsibility in the confession scene | eh-theology | eh-existential | R05 route-in; responsibility argument invites R06. |
| 13 | How free is Eliora when she pleads obedience? | eh-existential | eh-theology (only if obedience is to a religious authority) | R06 route-in. |
| 14 | Restructure Lobby hierarchy; icons show names on press | eh-vn-ui | eh-a11y-i18n | Accessible name must match disclosed label. |
| 15 | Vietnamese diacritics break during typewriter reveal | eh-a11y-i18n | eh-runtime | Grapheme segmentation + reveal timing. |
| 16 | Focus lost after closing Settings at 200% zoom | eh-a11y-i18n | eh-vn-ui | Focus restoration; layout reflow. |
| 17 | Auto keeps running when a panel opens/closes, choice jumps | eh-runtime | eh-verification | R09 route-in; needs fake-clock test. |
| 18 | Loading while a video plays replays the old voice | eh-media | eh-runtime, eh-persistence | Epoch-stale callback; load path. |
| 19 | Add a save-sync endpoint with revision check | eh-backend | eh-persistence | Not in design (§14) → PROPOSAL for Core first. |
| 20 | Migrate old saves and handle concurrent writes from two tabs | eh-persistence | eh-verification | R12 route-in. |
| 21 | Prevent new deploy from reading old graph from cache | eh-cache | eh-persistence | graphHash/restore compatibility. |
| 22 | Reduce Lobby draw calls while Settings is open | eh-performance | eh-vn-ui | R14 route-in; covered-scene state. |
| 23 | Regression-test game load and capture evidence | eh-verification | eh-persistence | R15 route-in. |
| 24 | Style a choice button (pressed/hover) | eh-vn-ui | eh-a11y-i18n | Contrast/focus ring. |
| 25 | Change WebGL glass tint in the chapel | eh-vn-ui | eh-performance | R05 route-out; art direction stays Core's. |
| 26 | Interpret the stained-glass motif | eh-theology | eh-story | Symbolism → narrative use. |
| 27 | Polish the quick-save icon | eh-vn-ui | eh-a11y-i18n | R11 route-out. |
| 28 | Change save transaction isolation / durability | eh-persistence | eh-verification | R07 route-out. |
| 29 | Fix stale IndexedDB transactions | eh-persistence | — | R02 route-out. |
| 30 | Optimize SQLite indexes | eh-persistence | eh-backend (if query shape is API-driven) | R10 route-out. |
| 31 | Reduce font cache misses | eh-cache | eh-performance | HTTP/font caching first; perf measures effect. |
| 32 | Missing keyboard shortcut for a choice | eh-runtime | eh-a11y-i18n | `input/bindings.ts` → command mapping; key announced. |
| 33 | Write a new monologue in Vietnamese | eh-story | eh-a11y-i18n (only for length/wrap check at 360×800) | R08 route-out. |
| 34 | Show "Tiếp tục" only when a valid save exists | eh-vn-ui | eh-persistence | Visibility rule depends on slot validity. |
| 35 | A shared line after a merge says Eliora still carries the key | eh-continuity | eh-psyche | Key state differs by route. |
| 36 | Restore twice duplicates a spent key | eh-persistence | eh-psyche, eh-verification | Restore invariant. |
| 37 | Caption timing lags voice | eh-media | eh-a11y-i18n | Captions are an a11y surface. |
| 38 | WebGL listeners pile up after returning to title | eh-performance | eh-verification | Cleanup evidence. |
| 39 | Rate-limit / idempotency for `POST /api/v1/completions` | eh-backend | eh-verification | §14 design; server/ absent → stop and report. |
| 40 | Add a service worker for offline play | eh-cache | — | PWA needs ACCEPTed proposal → stop, draft proposal only. |
| 41 | Reduced-motion toggle should stop cathedral camera drift | eh-a11y-i18n | eh-performance, eh-vn-ui | Preference wiring + quality tier. |
| 42 | Suggest three titles for a poem | none | — | No eh-* skill; answer directly. |
| 43 | Psyche panel shows wrong value after load | eh-psyche | eh-persistence, eh-vn-ui | Projection vs restore vs display; start where the invariant lives. |
| 44 | Is "Ecce Homo" title framing risky for collective blame? | eh-theology | — | John 19 / Nostra Aetate §4. |

## 5. Duplication risks and tie-breaks

| Pair | Risk | Tie-break rule |
|---|---|---|
| story ↔ continuity | Both touch shared/merged lines. | Who writes words → eh-story. Who decides whether a statement is true on every path → eh-continuity. If both, eh-story is primary when new text is produced; eh-continuity is primary when only auditing existing text. Continuity veto: a line failing its check cannot ship regardless of prose quality. |
| psyche ↔ game-theory | Both reason about stat/item consequences. | Definitions, bounds, transitions, restore invariants → eh-psyche. Whether a player can exploit/dominate given those numbers → eh-game-theory. Game-theory never changes numbers; it reports to eh-psyche. |
| theology ↔ existential | Guilt, freedom, obedience overlap. | Named tradition, scripture, rite, doctrine → eh-theology. Named philosopher/concept without religious source → eh-existential. Kierkegaard: eh-existential primary, eh-theology support. Neither invents canon. |
| vn-ui ↔ a11y-i18n | Icons, focus rings, contrast, labels. | Look, hierarchy, states, layout → eh-vn-ui. Anything measured against WCAG, AT, keyboard focus or Vietnamese text shaping → eh-a11y-i18n. a11y has veto on regressions; vn-ui owns the aesthetic trade-off. |
| runtime ↔ media | Timing, epochs, cancellation. | Command acceptance, stamps, reduce/effects, auto/skip → eh-runtime. What happens to an emitted cue (play, settle, cancel, caption) → eh-media. Bug crossing load/epoch → eh-runtime primary if a stale stamp was accepted, eh-media primary if a stale callback mutated presentation. |
| backend ↔ persistence | Revisions, idempotency, SQLite. | HTTP contract, validation, status codes, logs → eh-backend. Schema, keys, transactions, migrations, durability (IndexedDB and SQLite) → eh-persistence. Server code is DESIGN only; both stop at "propose to Core" for new endpoints/tables. |
| cache ↔ performance | "cache miss", load time. | Freshness/correctness of versions and keys → eh-cache. Speed measured in frames/ms/memory → eh-performance. If the complaint is "slow", start eh-performance; if "wrong/old content", start eh-cache. |
| verification ↔ everyone | Every skill has a "verify" step. | Each domain skill defines *what* must hold; eh-verification owns *how evidence is produced and judged* (fixtures, seed/graphHash/buildId, matched captures, false positives). eh-verification is primary only when the request is about testing/evidence itself; otherwise it is a support added when a change needs a new or changed test. Never auto-add it to pure analysis/writing tasks. |
| vn-ui ↔ performance (extra) | Glass blur, Lobby. | Change motivated by look → eh-vn-ui; by measured cost → eh-performance; both preserve the other's acceptance check. |
| psyche ↔ persistence (extra) | Key count after restore. | Invariant definition → eh-psyche; storage/restore mechanism → eh-persistence; bug reports start at eh-persistence if the stored blob is wrong, eh-psyche if the projection from events is wrong. |

## 6. Conservative fallbacks

**No rule matches**
1. Classify by planned edit paths using §5 module boundaries: `src/engine/**`,`src/app/readingController.ts`,`readingTiming.ts` → eh-runtime; `src/app/mediaEffects.ts`,`src/adapters/**`,`src/content/media.json` → eh-media; `src/storage/**`,`src/contracts/save.ts`,`src/app/persistence.ts`/`restore.ts` → eh-persistence; `src/stage/cathedral/**` → eh-performance (with eh-vn-ui for look); `src/ui/**` → eh-vn-ui; `src/content/psyche.ts`,`src/app/psyche.ts` → eh-psyche; `server/**` → eh-backend; `vite.config.*`, headers → eh-cache; `tests/**` → eh-verification.
2. If paths are unknown too, select **no** eh-* skill, proceed with `CLAUDE.md` rules only, and state "no eh-* skill matched; reason". Do not load several skills "just in case".
3. Never escalate a false-friend hit (§3.1) to a content skill (story/theology/existential) without a narrative/doctrinal verb ("write", "interpret", "compare readings").
4. If the intent requires canon that does not exist (UNKNOWN in project-facts), route to the skill but its first output is "canon missing — PROPOSAL, needs Core".
5. If an intent needs a governance action (dependency, PWA, new endpoint, ADR, `.env`), select the skill for analysis only and stop at a proposal draft.

**Ask exactly one question only when** the two candidate interpretations select different primary skills AND would produce materially different edits (e.g. "fix the key" — item state vs keyboard key vs DB key, with no path/file context). Form: one closed question naming the options, e.g. "‘Key’ ở đây là chìa khóa đồng (vật phẩm), phím tắt, hay khóa trong DB?". Do not ask when paths disambiguate, when the difference is only which support skill to add (add the cheaper one and note it), or when the task is read-only analysis (cover both briefly instead).

Re-evaluate the selection when the diff expands into a new module path; announce added skills in one line.

## Summary
- Repo has no existing skills (`.claude/skills/` and `.agents/` absent); user level has only `find-skills` plus synced Anthropic skills. Target root should be `.claude/skills/eh-*` (Claude Code), not Codex `.agents/`.
- Main collisions: vn-ui vs frontend-design/design-critique/theme-factory (aesthetic drift), a11y-i18n vs two generic WCAG audits, verification vs testing-strategy/code-review/run, theology/existential vs deep-research, backend/persistence vs system-design/sql skills, psyche/vn-ui vs dataviz on "meter".
- Rule: eh-* is primary whenever ECCEHOMO code/content/invariants are touched; generic skills are supporting checklists only and never override CLAUDE.md or set art direction. find-skills never installs here.
- One-in/one-out boundaries given for all 15 skills; 44 intents mapped to exactly one primary (the six §F examples first, verbatim).
- 12 false friends defined with the context that makes each count; `faithColor`, "Kinh" (prayer vs glass), "key" (item/keyboard/DB/cache) are the highest-risk.
- Tie-breaks: writer vs auditor (story/continuity), definer vs exploiter (psyche/game-theory), tradition vs philosopher (theology/existential), look vs measured access (vn-ui/a11y), accepted-command vs cue-lifetime (runtime/media), contract vs storage (backend/persistence), wrong vs slow (cache/performance), evidence-only primary (verification).
- Fallback: route by module path; else no skill. Ask one closed question only when primaries and edits differ materially.
- Open items for Director: dual-client support decision (.claude vs .agents); routing block for CLAUDE.md must be a Core-approved patch; server/ is DESIGN so backend intents stop at proposals.
