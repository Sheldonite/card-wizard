# Card Wizard · Feedback and replay

This local release follows the [retention audit and comparisons with five games](retention-audit.md#what-comparable-games-do). The goal is to help players see why a hand worked, identify another decision worth trying and keep a record of the builds they enjoyed.

## Five minutes with the game

1. Open **How to play → Play guided deal**. Discard the 2♦ and play both Kings. Watch Window Basilisk and The Coven turn 60 into 720. The recap shows the arithmetic.
2. Start a campaign. Inspect a Familiar in the market to see its price, how much money you would have left and whether it pairs with your build. Open the finishing hand at cash-out to see the Ledger.
3. After a defeat, use **Practice this hand** to try a different play. Return to the original result or play a new run. The practice deal has the cards, draw order, resources and random state from the decision.
4. In the parlor, click the cat to see the best hand of the saved run. Open **Journal** to see bonds, mastery, trophies and the Weekly trial. The hearth shows the next unlock.
5. In **Weekly trial**, copy a code or preview one from a friend. Both players get the same rules and starting content. The archive keeps the past 12 weeks plus earlier weeks played on that profile.

## Review record

Each row had an implementation agent and a different reviewing agent. Scores reflect the reviewer's assessment of that feature. They do not measure player enjoyment or a change in retention.

| Change | Review | What the reviewer checked |
|---|---:|---|
| 1 · Guided start | 10/10 | The Two Kings, useful discard and ordering hints, an affordable Familiar or Egg and a clean return to the campaign |
| 2 · Scoring | 10/10 | Four milestones from 1,000 to one million, record and rescue cues, the finishing Ledger and a 200-step score with fewer than 25 animation beats |
| 3 · Familiar bonds | 10/10 | All 26 named combinations in the engine, improvised duos, MVP, visual evolution after three shared scoring hands and saved discoveries |
| 4 · Market | 10/10 | 500 next-blind forecasts, three specialty markets, trade cancellation and touch and keyboard inspection. The revised $6 Familiar Egg tooltip shows $4 left from $10. Interest appears at cash-out |
| 5 · Optional encounters | 10/10 | Seven visitors and 24 choices through the next blind, including costs, rejection of duplicate claims and preview agreement |
| 6 · Verdict | 10/10 | Unlocked content, best combination, Ledger, exact retry after a losing play or final discard, unchanged saves and instant replay |
| 7 · Evolving parlor | 9 → 10/10 | Five hearth stages, trophy ranks, spell books, seasonal decorations and profile-specific visitors. Fixed focus after pinning a visitor |
| 8 · Mastery | 9 → 10/10 | 15 engraved backs, 12 hand seals, gilded portraits, titles and the Endless sky. Fixed the section collapsing after equipping a back |
| 9 · Scheduled play | 9 → 10/10 Daily · 10/10 Weekly | Fixed manual seeds being treated as Dailies. Checked 730 Daily setups and 260 archived weeks across fresh and unrestricted profiles |
| 10 · Boss fights | 9 → 10/10 | All 28 practice solutions, full 52-card accounting, distinct musical phrases, pressure cues and one-hand wins. Fixed a mid-fight legacy record and boss music playing over the parlor |
| 11 · Odds and explanations | 10/10 | 53,600 probability comparisons and 1,260 boss decisions, including blocked hands, suppressed effects, previews and Ledger entries |
| 12 · Playtest notes | 10/10 | Local consent, erasure, event counts, retry windows and return days. Across 100 simulated markets, all 568 offers and 228 acquisitions matched the independent count |

**Integrated review received 10/10.** A separate reviewer ran four additional phone and desktop workflows with two profiles, four run modes and boss practice. After switching profiles, rehearsing losses and replaying, each save retained its expected hand and random state until it was explicitly replaced.

## Decisions worth playtesting

- **Encounter frequency.** An eligible boss market has a 28% chance of a visitor, with a maximum of two nonconsecutive visits in a campaign. Every offer can be declined.
- **Cosmetics.** A win with a deck or 12 blind clears unlock its back. Twelve scoring hands with a Familiar gild its portrait. Defeat a boss once for bronze, then three times in total or once in a single hand for gold. Existing deck wins count immediately. Detailed hand, boss and bond records accumulate from this release.
- **Shop prices.** The market shows the purchase price and remaining balance. Interest appears at cash-out when the actual amount is known.
- **Save boundaries.** Classic Daily, Grimoire Daily and Weekly each have their own save per profile. A new attempt can replace that mode's current attempt. The campaign remains parked. An older loss without a saved pre-play state cannot be rehearsed.
- **Local study.** Journal → Playtest notes is off by default. The next new Classic campaign after consent starts detailed measurements. First-bond elapsed time includes breaks. A quick retry requires playing a hand in another Classic campaign within ten minutes of losing. Return days use the device's local calendar. Other modes contribute only starts and tool use. Stopping and erasing notes leaves career and save data intact.

## Verification

The combined suite passed all 430 tests with no skips. Both the web version and the single-file edition built successfully. All 263 files referenced by the offline manifest were present. A live playthrough completed the guided deal with animations enabled and cleared The Thorn in the single-file build with a pair of Queens. Returning to the Journal confirmed that the study awarded no campaign win.

The original audit script checks 2,000 opening seeds under four decision rules. The scoring-only policy cleared 1,224 openings without discarding and 1,981 with a simple redraw strategy. Those results matched the baseline. All 730 Daily setups used the intended deck and difficulty, and the campaign remained saved. For `CW-AUDIT-0`, three clubs held with ten among 44 unseen cards gave 0% in one draw and 31.7% in five.

Run `node design/retention-audit.cjs` to reproduce the opening simulation. Run `node --test --test-concurrency=4 tests/*.test.js` to exercise game logic and browser flows. The browser tests use fresh temporary profiles with a local Chromium browser. Build the web version with `node build.mjs` or a single offline file with `node build.mjs --standalone --embed-music`.
