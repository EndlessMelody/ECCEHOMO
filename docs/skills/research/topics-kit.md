### R01 · eh-story · Narrative craft

- Route in: Viết cảnh Eliora che giấu một ký ức
- Route out: Fix the line break in an existing confession
- Deliver: scene brief, beat sheet, voice samples.
- Method: Give each beat a want, obstacle, decision, cost and observable change. Test a version with the exposition removed. Keep subtext in gesture, silence and phrasing.
- ECCEHOMO test: Vary what the character says, believes and withholds. Preserve deliberate ambiguity.
- Research starting points, verify each before citing:
  - <https://www.choiceofgames.com/2011/07/by-the-numbers-how-to-write-a-long-interactive-novel-that-doesnt-suck/>
  - <https://www.choiceofgames.com/2010/03/5-rules-for-writing-interesting-choices-in-multiple-choice-games/>
  - <https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md>

### R02 · eh-continuity · Branch logic and canon

- Route in: Kiểm tra mâu thuẫn sau khi hai nhánh nhập lại
- Route out: Fix stale IndexedDB transactions
- Deliver: event ledger, knowledge matrix, branch counterexample.
- Method: Trace prerequisites and postconditions of every branch. Separate world truth, belief, speaker knowledge and player knowledge. At joins, shared lines may assert only common facts unless guarded.
- ECCEHOMO test: If the key was returned, a later shared line cannot assert that Eliora still carries it.
- Research starting points, verify each before citing:
  - <https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md>
  - <https://www.inklestudios.com/ink/>
  - <https://www.choiceofgames.com/2011/07/by-the-numbers-how-to-write-a-long-interactive-novel-that-doesnt-suck/>

### R03 · eh-psyche · Character systems and inventory

- Route in: Dùng chìa khóa mở ký ức, cập nhật Memoria
- Route out: Explain Christian memory in Augustine
- Deliver: stat glossary, transition table, item ledger.
- Method: Project owned items and stats from accepted events. Define domain, bound, trigger, feedback, reversal and restore invariant. Separate author intent from numbers.
- ECCEHOMO test: Compare keeping, leaving, spending and reloading the key. Faith is not a universal moral score.
- Research starting points, verify each before citing:
  - <https://www.cs.northwestern.edu/~hunicke/MDA.pdf>
  - <https://www.choiceofgames.com/2010/03/5-rules-for-writing-interesting-choices-in-multiple-choice-games/>
  - <https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md>

### R04 · eh-game-theory · Strategic choice and incentives

- Route in: Tìm chiến thuật thống trị ở nhánh phản bội
- Route out: Style a choice button
- Deliver: information sets, preference profiles, dominance audit.
- Method: Define players, actions, information, credible beliefs, ordinal preferences and consequences. Distinguish individual decisions under uncertainty from interactive strategic games.
- ECCEHOMO test: Compare choices for a loyal player, a truth seeker and a replay optimizer. State assumptions before using equilibrium concepts.
- Research starting points, verify each before citing:
  - <https://plato.stanford.edu/entries/game-theory/>
  - <https://plato.stanford.edu/entries/epistemic-game/>
  - <https://www.cs.northwestern.edu/~hunicke/MDA.pdf>

### R05 · eh-theology · Theology and religious symbolism

- Route in: Đối chiếu mặc cảm tội lỗi với trách nhiệm trong cảnh xưng tội
- Route out: Change WebGL glass tint in the chapel
- Deliver: passage dossier, tradition matrix, motif register.
- Method: Identify tradition, textual witness, translation, historical horizon and genre. Distinguish scripture, doctrine, scholarship, a character’s belief and invented ritual.
- ECCEHOMO test: Read John 19 in context. Test two readings of the title and how each changes agency. Do not generalize one denomination to all Christians.
- Research starting points, verify each before citing:
  - <https://www.biblegateway.com/passage/?search=John%2019&version=NRSVUE>
  - <https://www.vatican.va/archive/ENG0015/_INDEX.HTM>
  - <https://www.vatican.va/content/catechism/en/part_three/section_one/chapter_one/article_3/i_freedom_and_responsibility.html>
  - <https://plato.stanford.edu/entries/augustine/>

### R06 · eh-existential · Existential philosophy

- Route in: Eliora tự do đến đâu khi viện cớ vâng phục?
- Route out: Fix a missing choice shortcut
- Deliver: argument map, counterreading, scene variants.
- Method: Locate each concept in a specific work. Reconstruct premise, inference, objection and reply. Contrast two perspectives fairly. Translate conflict into an action and a cost.
- ECCEHOMO test: Compare Kierkegaard and Sartre on commitment without declaring them equivalent. Test whether the scene works with philosophical labels removed.
- Research starting points, verify each before citing:
  - <https://plato.stanford.edu/entries/existentialism/>
  - <https://plato.stanford.edu/entries/kierkegaard/>
  - <https://plato.stanford.edu/entries/sartre/>
  - <https://plato.stanford.edu/entries/camus/>
  - <https://plato.stanford.edu/entries/beauvoir/>

### R07 · eh-vn-ui · Visual novel UI and interaction

- Route in: Phân cấp Lobby và làm icon hiện tên khi bấm
- Route out: Change save transaction isolation
- Deliver: visual hierarchy sheet, interaction states, matched captures.
- Method: Check primary CTA before hover, icon disclosure, dialogue measure, nameplate, rail and scene occlusion. Map every press to one command. Compare at rest and in motion.
- ECCEHOMO test: Show Continue only when valid. Reversible commands reveal their state. Confirm destructive loads. Preserve art direction.
- Research starting points, verify each before citing:
  - <https://naninovel.com/guide/gui>
  - <https://key.visualarts.gr.jp/summer_rb/manual/index.html>
  - <https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/>
  - <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>

### R08 · eh-a11y-i18n · Accessibility and Vietnamese localization

- Route in: Dấu tiếng Việt vỡ khi chạy chữ, lỗi focus ở zoom 200%
- Route out: Write a new monologue in Vietnamese
- Deliver: grapheme samples, focus order, accessibility evidence.
- Method: Check grapheme reveal, full accessible utterance, semantic names, touch, reflow, contrast, reduced motion and focus restoration. Separate tree inspection from actual screen-reader tests.
- ECCEHOMO test: Verify “nguyện”, “tưởng”, decomposed accents and a long name on 360×800. Do not duplicate live announcements.
- Research starting points, verify each before citing:
  - <https://www.w3.org/TR/WCAG22/>
  - <https://www.unicode.org/reports/tr29/>
  - <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>

### R09 · eh-runtime · Narrative engine and timing

- Route in: Auto tiếp tục chạy khi đóng mở panel và làm nhảy choice
- Route out: Draft a new choice scene
- Deliver: transition matrix, command trace, fake clock tests.
- Method: Identify the single command owner. Check stamp, accepted transition, effects, cancellation, pause, resume and idempotency. Model rapid input, tab suspension, replay and restore.
- ECCEHOMO test: Auto must stop at a choice. Advance while revealing completes text before progression. Reject stale stamps.
- Research starting points, verify each before citing:
  - <https://react.dev/reference/react/useEffect>
  - <https://nodejs.org/api/test.html>
  - <https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md>

### R10 · eh-media · Stage, voice and cinematic synchronization

- Route in: Load lúc video chưa kết thúc làm voice cũ phát lại
- Route out: Optimize SQLite indexes
- Deliver: cue sheet, lifetime diagram, media request ledger.
- Method: Map asset availability, clock owner, stage and audio intents, timeout, cancellation and captions. Separate durable presentation from one-shot cues.
- ECCEHOMO test: Null assets must settle immediately. A delayed callback from the previous epoch cannot mutate the loaded scene.
- Research starting points, verify each before citing:
  - <https://www.w3.org/TR/media-timed-events/>
  - <https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices>
  - <https://react.dev/reference/react/useEffect>

### R11 · eh-backend · Backend APIs and application boundaries

- Route in: Thêm endpoint đồng bộ save có kiểm tra revision
- Route out: Polish the quick-save icon
- Deliver: API contract, error catalogue, request lifecycle tests.
- Method: Confirm the actual stack. Define request, response, ownership, authorization boundary, idempotency, conflict handling, limits, diagnostics and offline behavior.
- ECCEHOMO test: Retrying a save must not create a duplicate or overwrite a newer revision. Keep credentials and private saves out of logs.
- Research starting points, verify each before citing:
  - <https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/>
  - <https://fastify.dev/docs/latest/Reference/Lifecycle/>
  - <https://nodejs.org/api/test.html>

### R12 · eh-persistence · Database and save integrity

- Route in: Migrate save cũ và xử lý ghi đồng thời từ hai tab
- Route out: Reduce font cache misses
- Deliver: schema map, migration fixtures, failure and recovery matrix.
- Method: Distinguish IndexedDB transactions and SQLite durability. Inspect transaction scope, indexes, schema version, graphHash, validation, concurrent writers and non-destructive recovery.
- ECCEHOMO test: Restore twice and check decision history and key count. Simulate quota failure and preserve the last valid save.
- Research starting points, verify each before citing:
  - <https://www.w3.org/TR/IndexedDB-3/>
  - <https://www.sqlite.org/lang_transaction.html>
  - <https://www.sqlite.org/wal.html>
  - <https://www.sqlite.org/foreignkeys.html>

### R13 · eh-cache · HTTP cache and content versioning

- Route in: Ngăn bản deploy mới đọc nhầm graph cũ từ cache
- Route out: Change the save schema
- Deliver: resource policy matrix, invalidation plan, cold and warm traces.
- Method: Separate browser HTTP cache, CDN, Cache API, memory and durable saves. For each asset identify owner, key, lifetime, validator, update, eviction and rollback.
- ECCEHOMO test: Verify mixed-version HTML/graph/hashed chunks cannot silently corrupt restore. Do not cache private data in shared layers. No unrequested service worker.
- Research starting points, verify each before citing:
  - <https://www.rfc-editor.org/rfc/rfc9111.html>
  - <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching>
  - <https://developer.mozilla.org/en-US/docs/Web/API/Cache>

### R14 · eh-performance · Three.js, WebGL and browser performance

- Route in: Giảm draw call của Lobby khi mở Settings
- Route out: Interpret the stained-glass motif
- Deliver: profile protocol, frame-time samples, cleanup evidence.
- Method: Profile before changing code. Separate CPU, GPU, React, shader compilation, fill rate, blur and pressure on memory. Keep frame-time percentiles distinct from web vitals.
- ECCEHOMO test: Measure idle, interaction, covered and resumed scenes under identical settings. Verify no frozen frame, listener accumulation or forced quality downgrade.
- Research starting points, verify each before citing:
  - <https://r3f.docs.pmnd.rs/advanced/scaling-performance>
  - <https://threejs.org/docs/pages/WebGLRenderer.html>
  - <https://web.dev/articles/vitals>
  - <https://playwright.dev/docs/trace-viewer>

### R15 · eh-verification · Regression tests and multimodal QA

- Route in: Kiểm tra hồi quy load game và chụp bằng chứng
- Route out: Suggest three titles for a poem
- Deliver: scenario matrix, reproduction script, evidence manifest.
- Method: Tie acceptance criteria to deterministic fixtures, input, expected state, observed state, evidence and recovery. Challenge false positives.
- ECCEHOMO test: A screenshot cannot prove no traffic. A silent recording without a track cannot prove audio behavior. Separate fallback from real GPU evidence.
- Research starting points, verify each before citing:
  - <https://playwright.dev/docs/trace-viewer>
  - <https://nodejs.org/api/test.html>
  - <https://developers.openai.com/blog/eval-skills/>
