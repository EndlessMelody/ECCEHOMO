---
type: review
tags: [eccehomo, skills, review, R05, R06]
---

# R06 (eh-existential) reviews R05 (eh-theology) · adversarial pass

Reviewed 2026-12-19, read-only. R05's folder was not edited. Files read in full: `SKILL.md`, `references/trial-imagery.md`, `references/passage-notes.md`, `references/worked-example.md`, `assets/theology-dossier.john19.example.md`, `assets/tradition-matrix.example.md`, `references/review-rubric.md`, and the S06, S07, S09, S15, S16 and S22 entries in `references/sources.md`. I ran `node .claude/skills/eh-theology/scripts/check-dossier.mjs assets/theology-dossier.john19.example.md`, which printed `OK 5 rows` with exit 0. The checker only verifies labels on `interpretation` and `counterreading` (`check-dossier.mjs:40`), so a pass there says nothing about the findings below.

Severity: **blocking** means it breaks R05's own rubric (R2/R8) or speaks for a tradition without a source. **should-fix** means it is misleading but labelled or contained. **note** means it is minor.

## A. Interpretation stated as fact
1. **should-fix** · `trial-imagery.md:7` is tagged "FACT (R05-S07 …)" and says "the Jews" in some Gospel passages *means* particular leaders. It is a FACT that the 1985 Notes say this. The exegesis itself is disputed, and R05 admits as much at `trial-imagery.md:23` and `passage-notes.md` §19:19-22. Fix: write "FACT: the 1985 Notes state that …".
2. **should-fix** · `john19.example.md:69` (D-jn19-03 `agency_effect`) says a faceless crowd "is the collective-blame mechanism". This is a causal claim about how blame works, with no label and no source. Label it INTERPRETATION, or cite a source.
3. **note** · `john19.example.md:42` has "FACT: … a Roman *titulus*". The verse says the governor wrote a title. "Titulus" is a scholarly category, so give it a source or move it into an INTERPRETATION clause.
4. **note** · `john19.example.md:22` (D-jn19-01 `tradition_notes`, Catholic) is accurately sourced but has no label. R8 says "every interpretive field labeled", and the checker does not enforce that.

## B. One denomination or text generalized
5. **blocking** · `john19.example.md:22` says "Jewish: no doctrinal position on this verse; Jewish concern is how trial scenes assign blame." That speaks for Judaism as a whole, and no checked source supports it. The same problem is at `john19.example.md:70`, which says "Jewish: concern documented by Jewish organizations" and cites R05-S22. Its own entry (`sources.md`, S22) is **failed** (HTTP 403). That fails rubric R8 ("cited failed source") and the matrix rule "Blank = no sourced position, never a guess". Fix: write "no sourced Jewish position in this pass (S22 failed)" until a Jewish-authored source is opened.
6. **should-fix** · `worked-example.md:39` says "Catholic, Lutheran, Jewish named in the row". The Jewish frame is one codifier, Maimonides (S16), and S16's own limits say "not all Jewish thought". Write "Maimonides (Jewish law)", as the matrix header at `tradition-matrix.example.md:12` already does.
7. **should-fix** · `john19.example.md:112` (D-q1-01) says "Kneeling prayer is a widespread Christian posture". This generalizes to "Christian" with no source, then marks the posture UNKNOWN. Delete the generalization and keep the UNKNOWN.
8. **should-fix** · `worked-example.md:29` reads Augsburg XI to mean "her silence need not be failure". S15 only establishes two things: absolution is retained, and listing *every* sin is not required. Choice B is withholding the act entirely, which is not the same as an incomplete list, so the source does not reach that far. Narrow it to "not naming every detail need not be failure (Lutheran, Augsburg XI)", or find a source that covers silence.
9. **note** · `passage-notes.md:11` says VIE1925 is "often called Bản Truyền Thống 1926". That claim has no source.

## C. Real tradition equated with the fictional institution
10. **pass, with what I checked** · I checked every `fictional_divergence` cell (D-jn19-01/02/03, D-q0-01, D-q1-01), the invented "phòng thú nhận / người lắng nghe" in the improved worked example, the matrix's "Fictional institution" column, and SKILL step 7. All of them keep real formulas, offices and seal law out, or defer them to Core. I found no counterexample. One residual risk: the PROPOSAL to rename `fides` to "Niềm tin" (`john19.example.md:96`) is sound, but it touches eh-psyche's glossary, so route it to eh-psyche and Core rather than adopting it in the dossier.

## D. Guilt vs responsibility kept apart from bad faith? Hidden existential claims?
11. **should-fix (most important)** · `john19.example.md:92` (D-q0-01 counterreading) argues from CCC 1735 (fear and habit diminish imputability) to "obedience-from-fear is not simply faith". There are two problems.
    - (a) §1735 is about how far an act can be *charged* to someone. It is not about whether an act counts as faith, so the inference goes past the source (S09, "Can establish").
    - (b) It hides a real tension with my analysis. In the CCC frame, fear *reduces* responsibility. In Sartre's frame (*B&N* Part One ch. 2, via R06-S03 §4.2), the plea "I was afraid / I was told" can itself be bad faith, which keeps the responsibility in place.

    These two readings pull in opposite directions and must both stay visible. Fix: restrict the counterreading to "in the CCC frame, deference from fear may carry less imputability". Then add to `phil_argument` something like "PROPOSAL: tension with Sartrean bad faith, see R06 D-q0-01#a; the game does not decide."
12. **should-fix** · `john19.example.md:117` (D-q1-01 `agency_effect`) says "prayer as deferral (she hands the decision away)". This is an existential reading (deferral, evasion of choice) brought in with no label or source. The counterreading on the line above correctly writes "R06 may test this". Label `agency_effect` INTERPRETATION and write `phil_argument: pending R06 (bad-faith reading)`.
13. **should-fix** · `john19.example.md:100` (D-q0-01) lists `R06-S03` (SEP Sartre) under `sources`, but no claim in the row uses it. A citation with nothing attached looks like support. Either drop it or attach it to the `phil_argument` field once filled.
14. **pass** · R6 (guilt vs responsibility) is met in the confession worked example (`worked-example.md:28`): felt guilt and responsibility are written separately, and the frames are CCC 1735 and Maimonides 2:9. Neither is called Sartrean, and no existential claim is made there.

## E. Hand-off and join
15. **pass** · `john19.example.md:5` maps my rows to `D-q0-01#a/#b/#c`. My `philosophy-columns.md` now uses the same IDs. The `phil_work_locator` and `phil_argument` fields are present in every row (R11).
16. **note** · Ask R05 to extend `check-dossier.mjs` with two checks: (i) any cited source ID whose status is `failed` causes exit 1, which would have caught finding 5; (ii) `tradition_notes` and `agency_effect` must carry a label. I am not editing the script.

## Verdict
There is one **blocking** finding (5), the unsourced "Jewish" position and the citation of a failed source. Fixing it takes two lines in the example dossier. Findings 1, 2, 6, 7, 8 and 11–13 are should-fix. The skill's core design is sound: the trial gate, the matrix limits and the fiction divergence all hold up.
