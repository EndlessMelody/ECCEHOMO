---
type: research-report
tags: [eccehomo, skills, research, theology]
---

# R05 · eh-theology · return object

## ID and scope
R05, skill `eh-theology`. Scope: sourcing and checking scripture, doctrine, practice and sacred motifs used in ECCEHOMO writing; separating scripture, doctrine, scholarship, character belief and invented ritual; the collective-blame gate for trial imagery; owner of shared artifact #4 (theology/philosophy dossier).

## Non-goals
Philosophy of freedom without a religious source (eh-existential). Stat values, deltas, item states (eh-psyche). Prose and voice (eh-story). Branch knowledge (eh-continuity). Glass tint, shaders, moods as rendering (eh-vn-ui, eh-performance). Pastoral advice for real people. Creating canon for the fictional institution.

## Existing overlaps
- eh-existential (R06): appends `phil_*` fields to dossier rows; join key `row_id`, variants `#a…` (reconciled; see `.claude/skills/eh-existential/assets/philosophy-columns.md`).
- eh-psyche (R03): owns `fides/voluntas/memoria` numbers; this skill only says what a stat means. Augustine's memory (Confessions X) is meaning only.
- eh-story (R01): writes scenes; calls this skill when a scene names a rite, verse or motif.
- eh-game-theory (R04): checks whether "pray" dominates.
- Installed plugin skills: none cover theology (brand-voice, design, legal, product etc. are unrelated).

## Checked files and symbols
- `src/content/psyche.ts:36-41` (Eliora, `fides` "Đức tin" / Fides, `voluntas`, `memoria`), `:44-51` brass-key notes, `:55-58` memory `chapel`, `:63-64` q0 options, `:68-73` q1 options. WIP/PROTOTYPE.
- `src/contracts/view.ts:156` `EnvironmentMood` (committed at HEAD line 128); `:117-122` `PsycheStatId`, `latin`.
- `src/stage/cathedral/states.ts:7-8, 18-24` `glassDamage`, mood table incl. `betrayal`, `absolution`.
- `src/ui/TitleScreen.tsx:55-57` wordmark ECCE / HOMO.
- `src/app/psyche.test.ts:33` stat labels asserted (a rename would touch it).
- `docs/proposals/P-004.md:17` "Fractured Faith"; `docs/proposals/P-005.md:62` rose window, altar (read-only).
- `D:\ECCEHOMO\phase-ii-living-cathedral.md:12-15` altar, manuscript, rose window.
- `docs/system-design.md`: no theology or title meaning found (grep "ecce|john|faith").

## Sources (full list `docs/skills/research/R05-sources.json`; annotated `.claude/skills/eh-theology/references/sources.md`)
| ID | Source | Status | Use |
|---|---|---|---|
| S01 | NRSVUE John 19 (BibleGateway) | checked | 19:5, 19:6, 19:16, 19:19-22 + footnotes |
| S02 | Vulgate John 19:5, 19:19 | checked | "Ecce homo", titulus |
| S03 | Kinh Thánh 1925 (VIE1925) | checked | "Kìa, xem người nầy!", "Vua dân Giu-đa" |
| S04 | BD2011, BPT Vietnamese | checked | register comparison |
| S05 | Catholic Vietnamese KPA/KPB (ktcgkpv.org) | failed | script-rendered |
| S06 | Nostra Aetate §4 (vatican.va) | checked | collective-blame teaching |
| S07 | 1985 Notes, Commission for Religious Relations with the Jews, IV.1-2 | checked | "the Jews" referents, responsibility |
| S08 | USCCB 1988 Criteria for Passion dramatizations | failed | 403 / unreadable PDF |
| S09 | CCC 1731-1738 | checked | freedom, imputability (1735) |
| S10 | CCC 1739-1742 | checked | grace and freedom; 1743-1748 pending |
| S11 | CCC 1430-1439, 1450-1467 | checked | interior penance, acts of penitent, seal |
| S12 | SEP Augustine (rev. 2024) §6.2, 7.3, 7.4 | checked | memory triad, will |
| S13 | Confessions X ch. 8-25 (New Advent) | checked | memory; translator unverified |
| S14 | OCA "Penance" | checked | Orthodox: God forgives, priest witness |
| S15 | Augsburg Confession XI, XII, XXV | checked | Lutheran private absolution, no enumeration |
| S16 | Maimonides, Teshuvah 1:1, 2:9 (Touger) | checked | vidui; restitution to persons |
| S17 | ELCA Declaration 1994 | checked | Lutheran repudiation of Luther's anti-Judaic writings |
| S18 | UBS TIPs "Jews" | checked | Ioudaioi renderings; Levine counterposition |
| S19 | von Wahlde, NTS 28 (1982) | checked (abstract) | referent dispute |
| S20 | NRSVUE Mt 16:19, 27:24-25, Jn 20:22-23, Jas 5:16 | checked | keys, blood cry, confession verses |
| S21 | Britannica rose window | failed | blocked |
| S22 | ADL Passion plays | failed | 403 |
18 checked, 4 failed. Primary/authoritative: S01-S03, S06, S07, S09-S11, S13-S16. Counterpositions: S18 (Levine vs "Judeans"), S07 limitation (Jewish critique of the Notes), S15 vs S11 on enumeration.

## Second plausible design (rejected)
A single JSON/CSV dossier with all R05 and R06 columns, validated by a schema. Rejected: Vietnamese prose cells are unreadable in wide tables, both skills would edit one file, and the reviewer workflow is Markdown. Chosen: one key/value table per row plus `check-dossier.mjs` (DR-eh-theology-01).

## One unsupported assumption
That the fictional institution is Christian-like enough that Christian sources are the relevant frame. Nothing in the repository says so beyond motif (cathedral, altar, "Fractured Faith"). If Core makes it non-Christian or syncretic, the tradition matrix still applies to allusions, but the fictional-divergence defaults change.

## Hard edge case
The title itself. "ECCE HOMO" quotes the governor at a trial. Any trial scene in the game therefore invites reading as Passion staging, and the gate must apply even when no Jewish reference is present, because a uniform crowd demanding a verdict on a displayed person reproduces the structure that produced collective blame. The gate keeps named authority and plural motives, and refuses inherited-guilt lines entirely.

## What would change the recommendation
- Reading S08 (USCCB Criteria) or a Jewish-authored source on Passion staging (S22 replacement): may add gate items.
- Core approving an institution bible: replaces "invented by default" with defined rites.
- A Catholic Vietnamese text (S05): may change the Vietnamese wording used for allusions.
- `psyche.ts` committed or replaced: anchors and PROTOTYPE rows change.

## Unresolved decisions for Core
1. Does `fides` keep the label "Đức tin" (theological-virtue register) or become "Niềm tin" / a descriptive label? (R06 proposes "vâng lời" for the effect label; one combined question.)
2. Is the fictional institution Christian, Christian-derived, or other?
3. Does the institution have a confession seal, and who forgives in its rite?
4. Which Vietnamese Bible (Protestant 1925, BD2011, Catholic KPA/KPB) is the allusion base?
5. Is the title meant as reading A (display as power) or B (Johannine irony), or deliberately open?

## Confidence
- Text and translations of John 19:5, 19:19-22: high (S01-S04).
- Nostra Aetate §4 and 1985 Notes content: high (S06, S07).
- CCC freedom and penance summaries: high for paragraphs read; 1422-1429, 1468-1498, 1743-1748 not read.
- Orthodox, Lutheran, Maimonidean frames: medium (one text each; not representative of whole traditions).
- Rose-window symbolism: low (no source; left UNKNOWN).
- Interpretations A/B: medium (labeled INTERPRETATION; no commentary opened beyond scholarship surveys).

## Negative triggers (must NOT route here)
1. "Đổi màu kính cửa sổ hoa hồng trong nhà nguyện" / change WebGL glass tint in the chapel → eh-vn-ui / eh-performance.
2. "Eliora tự do đến đâu khi viện cớ vâng phục?" (no religious source) → eh-existential.
3. "tang fides len 2 khi quy xuong" / tune the fides delta → eh-psyche.
4. "Viết lại đoạn độc thoại cho mượt" / smooth a monologue's prose → eh-story.
5. "Mood absolution bị giật khung hình" / absolution mood drops frames → eh-performance.
6. "Is praying always the best option for score?" → eh-game-theory.

## Positive triggers (must route here)
1. "Đối chiếu mặc cảm tội lỗi với trách nhiệm trong cảnh xưng tội."
2. "Does this trial scene risk blaming Jews? Check Nostra Aetate."
3. "doi chieu ban dich Ga 19,5 Ecce homo tieng Viet" (unaccented).
4. "Can the Order's absolution use the Catholic formula?"
5. "Biểu tượng chìa khóa và bàn thờ có nghĩa gì trong Kinh Thánh?"
6. "Fill the theology dossier row for John 19:19, the title on the cross."

## Files written
- `.claude/skills/eh-theology/SKILL.md`
- `.claude/skills/eh-theology/references/{rationale,sources,worked-example,review-rubric,passage-notes,trial-imagery}.md`
- `.claude/skills/eh-theology/assets/{theology-dossier.starter,theology-dossier.john19.example,tradition-matrix.example,motif-register.example}.md`
- `.claude/skills/eh-theology/scripts/check-dossier.mjs`, `check-dossier.test.mjs` (node --test: 11 pass, 0 fail after revision)
- `docs/skills/research/R05-eh-theology.md`, `docs/skills/research/R05-sources.json`
- `docs/skills/reviews/R05-reviews-R06.md`

## Revisions (2026-12-19, after `docs/skills/reviews/R06-reviews-R05.md`)
| # | Finding (R06) | Result |
|---|---|---|
| 1 | trial-imagery.md: 1985 Notes tagged plain FACT | fixed: "FACT: the 1985 Notes state that…", exegesis marked disputed |
| 2 | D-jn19-03 agency_effect "collective-blame mechanism" unlabeled | fixed: labeled INTERPRETATION (no source for the mechanism), softened to "can carry" |
| 3 | D-jn19-02 "Roman titulus" as FACT | fixed: FACT keeps only what the verse says; "titulus" moved to INTERPRETATION, unsourced |
| 4 | D-jn19-01 tradition_notes unlabeled | fixed: labeled FACT |
| 5 | **blocking** · unsourced Jewish position (D-jn19-01) and citation of failed R05-S22 (D-jn19-03) | fixed: both now read "no sourced Jewish position in this pass (R05-S22 failed; UNKNOWN)"; S22 removed from `sources`. Checker now exits 1 on any cited failed source |
| 6 | worked-example "Jewish" frame = Maimonides | fixed: "Maimonides 2:9 (Jewish law)", one codifier noted |
| 7 | D-q1-01 "widespread Christian posture" | fixed: generalization deleted, UNKNOWN kept |
| 8 | Augsburg XI stretched to silence | fixed: narrowed to "not naming every detail" (XI, XXV); withholding the act entirely marked UNKNOWN |
| 9 | "Bản Truyền Thống 1926" unsourced | fixed: marked common usage, unsourced (UNKNOWN) in passage-notes |
| 10 | `fides` rename touches eh-psyche | fixed: routed to eh-psyche and Core as one question with R06's "vâng lời" |
| 11 | D-q0-01 CCC 1735 stretched to "not simply faith"; hidden Sartre tension | fixed: limited to imputability; `phil_argument` carries PROPOSAL on the tension with R06 D-q0-01#a; game does not decide |
| 12 | D-q1-01 "hands the decision away" unlabeled | fixed: INTERPRETATION · PROTOTYPE, deferral marked as R06's reading; `phil_argument: pending R06 (bad-faith reading…)` |
| 13 | D-q0-01 cites R06-S03 with no claim | fixed: removed from `sources`; referenced via R06 row in `phil_argument` |
| 16 | checker should catch failed sources and unlabeled tradition_notes/agency_effect | fixed: both checks added, 3 new tests |
| owed | Genesis 22 / Akedah / Hebrews 11 base row for R06 D-q0-01#c | added `D-gn22-01` from opened sources only: R05-S23 (NRSVUE Gen 22:1-19, Heb 11:17-19, checked) and R05-S24 (My Jewish Learning, "The Binding of Isaac", checked; educational site, limitation recorded). Second translation and doctrinal readings left UNKNOWN |

Still open: a Jewish-authored source on Passion staging (S22 failed) and the USCCB 1988 Criteria (S08 failed). Sources now 24: 20 checked, 4 failed.
Test after revision: `node --test .claude/skills/eh-theology/scripts/check-dossier.test.mjs` → tests 11, pass 11, fail 0; `check-dossier.mjs` on the example → `OK 6 rows`, exit 0.
