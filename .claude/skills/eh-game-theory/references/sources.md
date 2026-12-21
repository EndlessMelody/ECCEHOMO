# Sources · eh-game-theory (R04)

All accessed 2026-12-18. Machine-readable copy: [`docs/skills/research/R04-sources.json`](../../../../docs/skills/research/R04-sources.json). Access method: S01 and S02 were first read with WebFetch; when that tool hit its usage limit, S01–S05 were downloaded read-only with `curl` into the session scratchpad and read as text (`pdftotext` for S04). No source was cited from a search snippet.

## R04-S01 · Ross, Don. "Game Theory." *Stanford Encyclopedia of Philosophy*
- Edition: Winter 2024 archive (`https://plato.stanford.edu/archives/win2024/entries/game-theory/`); first published 25 Jan 1997. The live page header says "substantive revision Sun Sep 3, 2023", the citation page says last modified 17 Nov 2024. Live URL `https://plato.stanford.edu/entries/game-theory/`.
- Locators used: §1 (parametric vs non-parametric choice; the bridge examples), §2.2 (games and rationality; strategy as a complete program of play), §2.3–2.4 (trees, information sets, backward induction), §2.5 (Nash equilibrium; weak dominance and why deleting weakly dominated strategies is contested), §2.6 (subgame perfection), §8 (behavioural evidence).
- Establishes: the vocabulary and its preconditions; that game-theoretic analysis is needed only where other agents' choices depend on anticipating yours (§1).
- Cannot establish: anything about how ECCEHOMO players behave; any design rule.
- Limitation: encyclopedia overview, one author's framing (Ross's economics-oriented reading). §8 is itself the counterposition: laboratory subjects often deviate from textbook predictions.
- Review trigger: new SEP revision; or if ECCEHOMO adds an adaptive or multiplayer system.

## R04-S02 · Pacuit, Eric and Olivier Roy. "Epistemic Foundations of Game Theory." *SEP*
- Edition: Fall 2025 archive (`https://plato.stanford.edu/archives/fall2025/entries/epistemic-game/`), substantive change; first published 13 Mar 2015.
- Locators: §1.1 (game as interdependent decision problem), §1.2 (strategic uncertainty and higher-order information), §1.3 (ex ante / ex interim / ex post stages), §3.1–3.1.2 (rationality and common belief in rationality yield iterated strict dominance), §3.4 (iterated weak dominance and cautious beliefs).
- Establishes: beliefs about *other players* are what make a situation strategic; iterated weak dominance is order-dependent and conflicts with "cautious" beliefs, so weak-dominance verdicts need care.
- Cannot establish: that players of a narrative game reason this way.
- Limitation: technical; examples are abstract two-player games.
- Review trigger: new revision; any proposal to use iterated elimination on a multi-agent model.

## R04-S03 · Steele, Katie and H. Orri Stefánsson. "Decision Theory." *SEP*
- Edition: Fall 2025 archive (`https://plato.stanford.edu/archives/fall2025/entries/decision-theory/`); first published 16 Dec 2015.
- Locators: §2.1 (ordinal utilities: only the order matters; any order-preserving transform represents the same preference), §1 axioms of completeness and transitivity (and §5.2 doubts about completeness), §5.4 (unawareness), §6–6.1 (sequential decisions; Ulysses; sophisticated vs resolute choice).
- Establishes: the single-agent framework this skill uses; why stat totals are not justified by ordinal preferences; that unawareness differs from uncertainty.
- Cannot establish: preferences of real players.
- Limitation: normative theory; §5.2 notes completeness may not be rationally required, so archetypes with full rankings are an idealization (counterposition).
- Review trigger: revision; if playtests show players cannot rank outcomes.

## R04-S04 · Hunicke, Robin, Marc LeBlanc and Robert Zubek. "MDA: A Formal Approach to Game Design and Game Research." 2004
- URL `https://users.cs.northwestern.edu/~hunicke/MDA.pdf` (downloaded from this host; the kit's `www.cs.northwestern.edu` form was not separately tested). 5-page PDF; its abstract says the framework was taught at the GDC Game Design and Tuning Workshop, 2001–2004. Publication venue not verified on the PDF.
- Locators: "MDA" section (mechanics → dynamics → aesthetics; designer and player see the chain from opposite ends), "Aesthetics" section (eight aesthetics, including Narrative, Discovery, Challenge, Submission).
- Establishes: rules (here, Psyche effects) produce run-time behaviour (e.g. replay optimization) that produces experience; players pursue different aesthetics, so "best" depends on which.
- Cannot establish: formal results; any metric.
- Limitation: a framework, not empirical; criticised elsewhere for being mechanics-centric (not verified in this round).
- Review trigger: if the team adopts a different design framework.

## R04-S05 · Fabulich, Dan. "5 Rules for Writing Interesting Choices in Multiple-Choice Games." Choice of Games LLC blog, 28 Mar 2010
- URL `https://www.choiceofgames.com/2010/03/5-rules-for-writing-interesting-choices-in-multiple-choice-games/`.
- Locators: Rule 1 (real consequences, including stat effects), Rule 2 (a basis to decide), Rule 3 ("No option should be obviously better or worse than all the others"), Rule 4 (player types: gamist, dramatist, simulationist, explorationist), Rule 5 (break the rules; fake choices are discovered on replays).
- Establishes: practitioner criteria matching the audit's flags; that hiding consequences does not fix a lopsided choice (Rule 3).
- Cannot establish: that the rules hold for ECCEHOMO's audience.
- Limitation: practitioner opinion from one studio; player types derive from tabletop RPG theory.
- Review trigger: studio guidance changes; playtest contradicts.

## R04-S06 · Sid Meier, "interesting decisions" (GDC talk) · status: pending
- Not opened (WebFetch limit reached; no verifiable transcript located). **Not cited for any claim.** Re-check: find an official GDC Vault page or transcript.

## Counterposition summary
S01 §8 (behavioural deviation), S03 §5.2 (incompleteness) and S05 Rule 5 (choices without clear grounds can be fun for explorers) all limit how far a dominance audit can speak for real players. The skill therefore reports findings as questions for the author, not defects.
