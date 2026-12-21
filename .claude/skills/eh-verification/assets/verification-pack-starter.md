---
type: verification-pack
scenario_id: ""
owner: ""
base_sha: ""
status: draft            # draft | ready-to-run | executed | closed
verdict: inconclusive    # pass | fail | inconclusive (pass needs an executed oracle)
---

# Verification pack · <scenario id> · <one-line behavior under test>

Fill top to bottom. Every "Observed" cell stays blank until something was actually run, and then names the run.
Evidence labels: FACT, OBSERVATION, INTERPRETATION, PROPOSAL, UNKNOWN (docs/skills/shared/decision-record.md). Add PROTOTYPE when touching the Psyche working script.

## 1. Acceptance criterion
- Behavior (one sentence a player would recognize):
- Source of the requirement (§ of docs/system-design.md, T-id, proposal, ADR):
- Oracle (what decides pass/fail; specified, derived from a model, implicit such as "no crash", or human review):

## 2. Scenario matrix
| ID | Fixture (seed · graphHash · mask) | Start state | Input (exact) | Expected state | Expected presentation | Observed (run id) | Evidence (manifest row) | Recovery / cleanup |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

Axes to consider before adding rows: project (desktop, mobile emulation), reduced motion on/off, store (MemorySaveStore, IndexedDB), save slot (quick, manual-NN, auto-N), timing (before/after persistence idle), renderer (none, SwiftShader, real GPU), network (none expected, API down via page.route).

## 3. Reproduction script
```text
Repro <id>
  seed        :
  graphHash   :
  buildId     :            # VITE_BUILD_ID; "dev" needs a git SHA
  gitSha      :
  mask        :            # 0–4095; bit i picks option at q<i> (0 → a, 1 → b)
  seq         :            # engine seq at the failing step
  input       :            # ordered list of controls, exactly as labeled in the UI
  browser     :            # engine + version + Playwright project + device descriptor
Steps
  1. npm ci && npm run mock      # expect the baseline hash in the output
  2.
Expected
Observed
Minimal automated form          # vitest (engine/app) first, Playwright only for DOM/IDB/browser behavior
```

## 4. Evidence manifest
Machine-checked copy: `<id>.evidence.json` validated by `node .claude/skills/eh-verification/scripts/check-evidence.mjs <file>`.

| Artifact | Kind | Proves | Cannot prove | Conditions |
|---|---|---|---|---|
| | | | | |

## 5. Bug report (only if a row failed)
seed · graphHash · buildId · mask · seq · input · browser (CLAUDE.md §11), plus expected, observed, first bad commit if known, and the regression test that now fails.

## 6. Regression test
- File and test name:
- Fails before the fix (run id):
- Passes after the fix (run id):
- What it does not cover:
