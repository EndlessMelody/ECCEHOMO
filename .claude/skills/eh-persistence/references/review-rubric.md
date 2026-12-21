# Review rubric (eh-persistence)

Apply to any diff touching the anchors in SKILL.md. Each item is PASS / FAIL / N/A with a file:line.

| # | Check | PASS when | FAIL when |
|---|---|---|---|
| 1 | Schema authority | `SaveV1`/`SaveBody` shape unchanged, or an ACCEPTed proposal ID is in the commit message | any field, literal or limit changes without proposal |
| 2 | Version bumps | store/index change bumps `DB_VERSION` with a cumulative `oldVersion < N` branch; body change bumps `schemaVersion` with a migration step | version reused, branch not cumulative, or downgrade path |
| 3 | Transaction scope | rows that must agree are written in one `readwrite` tx with `durability: 'strict'` | split across transactions or across IDB + localStorage |
| 4 | No foreign await | nothing but IDB requests between `transaction()` and `tx.done` | `fetch`, `crypto.subtle`, timers, React state awaited inside |
| 5 | Pure plan | decision logic in `commit.ts` shared by memory and IDB stores | logic duplicated in `idb.ts` only (memory tests no longer cover it) |
| 6 | Write guard | each write kind names its guard (lock, lease, revision) | new write kind without a guard |
| 7 | Untrusted read order | `findUnsafe` → envelope → future-schema → body → checksum → graphHash → verifyRun | Zod before `findUnsafe`, or checksum after migration |
| 8 | Non-destructive | no code path deletes or rewrites a row on read or on failure | auto-repair, `clear()`, `deleteDatabase`, "reset save" without export |
| 9 | Failure invariant | each touched matrix row asserts "no row changed" in a test | only UI assertions |
| 10 | "Đã lưu" honesty | success announced only after `tx.done` and refresh | announced on request issue |
| 11 | Derived state | projections recomputed from decisions | derived values persisted |
| 12 | Restore idempotent | restore-twice test exists for new restored state | restore appends/accumulates |
| 13 | Two tabs | versionchange/blocked handled or explicitly out of scope | new DB version without handlers |
| 14 | Import/export | export whitelists body; import goes to an empty slot by default with `expectedRevision`; ≤ 2 MiB checked before read | slot/revision/savedAt imported, silent overwrite |
| 15 | Privacy | no consent, outbox or tokens in saves/exports; no `VITE_*` secrets | any of them present |
| 16 | Backend boundary | no save reaches the server unless a save-sync proposal is ACCEPTed | save in any request body |
| 17 | SQLite (DESIGN) | migration in one tx before `listen`, `user_version`, WAL + chosen `synchronous`, `busy_timeout`, FK pragma if FKs | DDL outside migration, network FS, assumed FK enforcement |
| 18 | Evidence labels | claims labelled FACT/OBSERVATION/PROPOSAL/UNKNOWN; PROTOTYPE on psyche | psyche names treated as canon |
| 19 | Tests run | `npx vitest run` storage/app tests pass; `npm run verify` and `npm run e2e` reported with output | "should pass" without output |

Verdict: any FAIL in 1–4, 7–10 or 16 blocks; others need a note or follow-up ticket.
