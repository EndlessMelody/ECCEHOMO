# eh-verification · Review rubric

A reviewer (A4 or Core) applies every row. Any FAIL → the pack goes back; verdict cannot be `pass`.

| # | Check | PASS when | FAIL when |
|---|---|---|---|
| V1 | Requirement source | each row cites §15 T-id, proposal, ADR or is labelled PROPOSAL | criterion invented without a label |
| V2 | Oracle named | specified / derived / implicit / human stated per row | "it should work" |
| V3 | Fixture pinned | seed + graphHash recorded; hash equals the baseline or the difference is explained | hash missing or mock regenerated with another seed silently |
| V4 | §11 repro fields | seed, graphHash, buildId (+gitSha if `dev`), mask, seq, input, browser all present; `check-evidence.mjs` exit 0 | any missing; checker exit 1 ignored |
| V5 | Lowest layer | each row names its layer and pure oracles live in vitest | e2e-only row for an engine rule |
| V6 | Claims vs artifacts | every prose claim appears in the manifest `claims`, and the checker accepts it | prose says "no network" but manifest omits the claim |
| V7 | Limits stated | every artifact has non-empty `cannotProve` and `conditions` | "screenshot attached" with no conditions |
| V8 | Executed vs planned | Observed cells name a run (command, date, result); planned items say PLANNED | planned tests reported as passed |
| V9 | Counterfactual | at least one row that must *not* produce the outcome | only happy path |
| V10 | False-positive challenge | skips, stale locators, reverted-fix check considered and written down | green with a `test.skip` counted as pass |
| V11 | GPU / device honesty | software renderer and device emulation labelled as such | SwiftShader numbers presented as GPU performance; iPhone 13 project presented as an iPhone |
| V12 | Canon labels | Psyche names marked PROTOTYPE; no story fact promoted | "Eliora's key" stated as canon |
| V13 | Side effects | pack changes no gameplay, save shape, mock hash, deps, CI | test plan edits `ci.yml` or adds a dependency without a proposal |
| V14 | Privacy | traces shared outside the team contain no personal data (§15) | raw trace with profile data attached to an external issue |
