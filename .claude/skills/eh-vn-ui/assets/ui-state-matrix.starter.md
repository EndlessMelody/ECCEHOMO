# UI state matrix · <screen or change name>

Owner: eh-vn-ui · Consumers: eh-a11y-i18n, eh-verification · Date: <YYYY-MM-DD> · Branch/commit: <branch @ sha + "WIP" if uncommitted>
Labels: FACT / OBSERVATION / PROPOSAL / UNKNOWN (PROTOTYPE for Psyche names).

## 0. Run conditions (one row per capture run)
| Run | Viewport | Device (project) | Browser | Seed | graphHash | buildId | Renderer (quality/pace) | Reduced motion | UI scale | Forced colours | Save fixture |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A | <w×h> | desktop / mobile | chromium / webkit | 42017 | <sha-256> | <id> | <off/low/medium/high> / <pace> | true/false | <100> | true/false | empty / one-valid / all-invalid / loading |

## 1. Visual hierarchy sheet
| Rank | Element | Cues besides colour (≥ 2) | Measured (run) | Evidence |
|---|---|---|---|---|
| 1 | <primary CTA> | <size, rim, order, ornament> | <height px> | <file:line or capture> |
| 2 | <secondary> | | | |
| 3 | <utilities> | | | |
| — | <art zone never covered> | | | |

## 2. Interaction states table (every press → one command)
| Control (accessible name) | Shown when | Press → command | Guard | Visible + programmatic state after | Confirm? | Evidence |
|---|---|---|---|---|---|---|
| | | | | | | |

## 3. State matrix
| ID | Surface / control | rest | hover-focus | pressed | after | Behavioural assertion | Result | Label |
|---|---|---|---|---|---|---|---|---|
| | | <capture file> | | | | <e.g. aria-pressed flips once; node unchanged> | PASS/FAIL/UNKNOWN | |

## 4. Matched-capture checklist
- [ ] Pointer parked off-screen before `rest`.
- [ ] Same viewport, device, browser, seed, graphHash, buildId, renderer, reduced-motion, UI scale for all phases.
- [ ] Fonts ready (`document.fonts.ready`) before every capture.
- [ ] Static background (cathedral off) for pixel baselines; motion-on captures marked review-only.
- [ ] `hover-focus` taken twice where hover and keyboard focus differ.
- [ ] `after` waited for the command (caption visible, attribute flipped, dialog open) and not longer than the caption lifetime.
- [ ] Disabled controls: `after` shows the reason and no state change.
- [ ] Manifest passes `node .claude/skills/eh-vn-ui/scripts/check-capture-manifest.mjs <file>`.

## 5. Open items for Core
| # | Question (one sentence) | Options | Reversible? |
|---|---|---|---|
