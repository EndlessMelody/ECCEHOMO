# Accessibility and Vietnamese text evidence sheet (starter)

Owner: eh-a11y-i18n · Consumes: eh-vn-ui UI state matrix (#5) row IDs · Consumers: eh-verification, Core review
Date: <YYYY-MM-DD> · Branch @ sha: <branch @ sha, "+WIP" if uncommitted> · buildId: <id> · Seed: 42017 · graphHash: <sha256>
Settings state: reveal <typewriter|fade|instant> · speed <15–90> · reducedMotion <app/system> · highContrast <on/off> · uiScale <%>

Evidence tiers (never merge them):
- **T1 automated rule check**: axe via `@axe-core/playwright` (version from package.json). Proves rule conformance it can detect. Cannot hear speech.
- **T2 accessibility-tree inspection**: Playwright `ariaSnapshot()`/locators, browser DevTools Accessibility pane. Proves names, roles, states, live-region attributes. Cannot prove what an AT announces.
- **T3 real screen reader**: named AT + version + browser + OS, with log or recording. The only tier that can claim an announcement result. If not performed: **NOT RUN**.

## 1. Grapheme samples
Command: `node .claude/skills/eh-a11y-i18n/scripts/grapheme-check.mjs [--form=NFD] "<text>"` · Node version: <v24.x>

| Sample | Form | UTF-16 len (NFC/NFD) | Graphemes | Splitting steps | Exit | App frame test result |
|---|---|---|---|---|---|---|
| nguyện | NFC | | | | | |
| nguyện | NFD | | | | | |
| tưởng | NFC / NFD | | | | | |
| stacked marks `a\u0306\u0301\u0323` | raw | | | | | |
| long name (synthetic, not canon) | NFC | | | | | |

## 2. Focus order table (one per screen and viewport)
Screen: <title|dialogue|choice|menu|dialog> · Viewport: <WxH> · Initial focus: <control> · How measured: Tab / Shift+Tab

| # | Control (accessible name) | Role / state | Visible when focused? (2.4.11) | Matrix row (R07) | Tier | Result |
|---|---|---|---|---|---|---|
| 1 | | | | | T2 | |

Restoration after close:

| Overlay | Opened from | Closed by | Expected focus | Actual | Tier | Result |
|---|---|---|---|---|---|---|
| | | Esc / button | opener, else primary | | | |

## 3. Announcements
| Event | Expected utterance (once) | T2: region text/attrs | T3 NVDA <ver> + <browser> | T3 VoiceOver <ver> + Safari <ver> | Duplicate? |
|---|---|---|---|---|---|
| Line enters | `<name>. <text>` | | NOT RUN | NOT RUN | |

## 4. Layout, contrast, motion, targets
| Check | Condition | Measure | Tier | Result | Label |
|---|---|---|---|---|---|
| Reflow 1.4.10 | 320 CSS px (1280 @ 400%) | horizontal scroll px | | | |
| Resize 1.4.4 | 200% text | clipped items | | | |
| 360×800 long name | | plate lines, overlap | | | |
| Contrast 1.4.3 | worst glass state, no blur | ratio | | | |
| Reduced motion | system / in-game | reveal instant, scene still | | | |
| Target 2.5.8 | smallest target | CSS px | | | |

## 5. Findings → decision records
| ID | Finding | Label | DR | Owner | Status |
|---|---|---|---|---|---|
