# Card Wizard · Why play another hand?

**Retention and feedback audit** · 13 December 2026 · Local build at `e8f31e1`

This audit describes the original build. The [release review](release-review.md) covers the implemented changes and follow-up checks. The reproduction script runs against the current working tree.

**The biggest opportunity is to help players discover a combination they want to repeat.** Card Wizard can make two Kings worth twelve times their normal score in the second round. The game animates each bonus, then itemizes the cash reward. If you miss the trigger, it’s hard to know which card to buy next.

**Recommended order**

- **Fix now** — correct the draw odds and one-hand clear message. Protect campaign saves and make Daily challenges consistent.
- **Test first** — teach discards, point to an affordable Familiar and let players review the decisive hand.
- **Test next** — use the result screen to offer one relevant puzzle or newly earned build. Preserve one-click replay.
- **Hold off** — leave the score targets, speed of scoring and content pool alone until playtests show where people stop.

## One run that shows the problem

I played a fresh Arcane Deck campaign at Ember difficulty in the local browser build. I deliberately lost to the first boss to inspect the result. The last column shows proposed changes.

| Moment | What happened | What would close the loop |
|---|---|---|
| Small Blind | I held four clubs, discarded the other four cards and drew the J♣. The flush scored 328 against 300. Three unused hands earned $3, putting $10 in my purse after the bounty. | On a weak opening, show how a discard saves a hand and how saved hands pay for upgrades. |
| Moonlit Market | I bought The Coven for $4 and spent $6 on a Familiar Egg. I picked Window Basilisk. The tutorial told me to move +Mult before ×Mult. Neither Familiar supplied ×Mult. | Tell me what I can do with this pair of purchases. “Face cards now earn extra Chips. Both Familiars count toward The Coven.” |
| Big Blind | K♥ + K♣ scored **720 against 450**. I saw the animated triggers. The next screen itemized the $7 payout and had no direct hand breakdown. | Keep a short line beside the winnings. “Window Basilisk +60 Chips · The Coven +6 Mult · 90 × 8 = 720.” Let me expand the existing Ledger. |
| The Sandglass | At 462/600 I deliberately played 3♦ for 35 with a pair of Jacks available. The verdict correctly reported a 103-point miss, best hand, build and play counts. | Offer **Practice this hand** next to Play Again. Same cards, no campaign consequences. The Jacks alone score 640 under this boss. |

I reconstructed both scoring situations in the engine. The unmodified Kings score (10 + 20) × 2 = 60. With those Familiars they score (10 + 20 + 60) × (2 + 6) = 720 **in either order**. The Sandglass strips the first Jack’s rank Chips while both face bonuses still apply. That is a lesson a player can discover in seconds by trying again.

## What I would change first

### 1. Teach the discard decision before tuning difficulty

The [walkthrough](../walkthrough.js#L7) teaches Play, Buy and Reorder. The [Hand Guide](../panels.js#L779) explains scoring and replacement cards separately. On the first table, selecting five unrelated cards can light up one scoring card while the guide continues to emphasize Play Hand. The default deal already looks for an Ace, a court card and three suits, which does little to teach the next decision. [Opening deal](../engine.js#L338) · [Selection feedback](../table.js#L393)

I ran the same 2,000 Arcane/Ember openings four ways. The median score for the best five-card selection was **64**. In 1,018 deals it scored below the 75 points per hand needed to average 300 in four plays. Only 187 deals had a one-play clear before discarding.

| Policy for the first Small Blind | No discards | Simple flush-seeking discards |
|---|---:|---:|
| Play only cards that score | 1,224 / 2,000 · 61.2% | 1,981 / 2,000 · 99.05% |
| Play all five, cycling extra cards | 1,590 / 2,000 · 79.5% | 1,988 / 2,000 · 99.4% |

These are **scripted clears**. The bot checks 56 combinations without looking at future draws. This measures how much the rules reward cycling cards. It cannot estimate a tutorial’s effect on players.

**First experiment.** On an unmodified opening hand, if the player selects a High Card with extra cards and discards remain, change the instruction once. “Gold edges show which cards score. Select unwanted cards and press Discard to replace them without spending a hand.” On a four-club draw, try “Keep the clubs and discard the others to try for a Flush.” Never force it. At payout, connect the saved hands to the purchase they made possible. Watch for overuse of flushes.

**Fix the odds before promoting them.** With seed `CW-AUDIT-0`, select 3♣, 7♣ and A♣, then open Deck → Draw odds. Ten clubs remain among 44 cards. The Flush entry gives 22.7% in one draw and 74.4% in five. Those are probabilities of finding **one club**. Completing the flush needs two, so the probabilities are **0% and 31.7%**. Use the existing `needed` field or explicitly label the current figures “draw at least one club.” [Calculation](../deck-matrix.js#L163) · [Displayed label](../deck-matrix.js#L319)

### 2. Make the first purchase pay off visibly

The [first standard Arcane shop guarantees a Familiar Egg](../market.js#L252). Of 1,981 shops reached by the scoring-only discard strategy, **251 (12.7%)** had no affordable Familiar on the counter. In 245 of those, the counter had no Familiar at all. The Egg was affordable in all 1,981. The [guide highlights the counter](../walkthrough.js#L139) while [packs occupy a separate shelf](../panels.js#L1588).

- On seed `LEARN91`, play 10♥ J♠ Q♠ K♥ A♥. The 324-point Straight leads to The Mirrors and The Trident. Buying The Mirrors [completes the lesson](../walkthrough.js#L325) with zero Familiars. Highlight an affordable Familiar or the Egg and mark success on acquisition. Let players skip.
- Replace the [two-Familiar threshold](../walkthrough.js#L225) with the [existing order check](../tactical-hud.js#L780). When ordering matters, the [Order of Operations puzzle](../playtest.js#L41) lets players turn **480 into 840** against an 800 target with the same Kings and one move.
- At the first real payoff, name the source and result. For an economy Familiar, surface its dollars at cash-out. For a hand-changing Familiar, show which combination became possible. For a score bonus, summarize the actual logged changes. Reuse the [Ledger](../tactical-hud.js#L512) on [payout](../panels.js#L1716) and [verdict](../panels.js#L1795) before the [next blind clears it](../engine.js#L334). Let players expand it without adding a pause.
- Make celebrations accurate. With `FEEDBACK3`, play 3♣ for 8, then A♠ 6♠ 4♠ J♠ 10♠ for 304. The [one-hand test](../table.js#L1026) checks whether the last hand alone covers the target. Require `playedCount === 1` for the one-hand label. Reserve a distinct callout for a final-hand rescue. The [boss achievement](../engine.js#L1573) already counts correctly.

### 3. Give a loss one useful consequence

The [verdict](../panels.js#L1795) already gives the exact gap, a build recap and instant replay. The player still has to work out what to change. Keep Play Again primary and choose **one** optional suggestion, with a clear way back to the game.

1. When a specific rule explains the failure, offer an existing Trial. For a silenced key Familiar against The Hollow Crown, use [Sacrifice to the Crown](../playtest.js#L123). For a bad multiplier order, use Order of Operations. [Practice already suspends the run](../table.js#L1219).
2. When a deck or challenge just unlocked, offer to start it. A face-card build reaching Ante 2 is a natural introduction to Court Gossip, with doubled Jacks through Aces. A player who favored Flushes could try Last Petal on reaching Ante 3. It starts Flush at level 2 and gives five discards but only two hands.
3. Otherwise, show one achievable goal from existing progress. After my loss the lobby still emphasized “No campaign wins yet” and “0 / 15 decks won.” “Reach Ante 2 to open Court Gossip” gives an earlier target. On a campaign win, offer the next stake alongside Endless.

A later prototype could reconstruct the actual last hand as practice. Save a single pre-play snapshot, including draw order, boss state and random state. Keep the original result final and exclude practice from unlocks, daily standings and run totals. Let the player find another line without claiming every loss was avoidable.

### 4. Make Daily safe to start and comparable across profiles

**Fix this before promoting either Daily.** The game [warns about replacement](../panels.js#L1056). Accepting still replaces the active campaign. In a disposable in-memory profile, saving a Daily over an active campaign also increased the abandonment counter by one. The [tracking logic](../progression.js#L323) treats the new seeded run as practice. [Play Again](../panels.js#L2067) launches a random run without a Daily key.

The [schedule](../daily-run.js#L262) chooses a deck and stake. [Launch](../table.js#L1232) passes the profile’s unlocks, so the [engine substitutes defaults](../engine.js#L195) when those choices are locked. On December 13, 2026, my fresh profile played Arcane/Ember under `DAILY-20261213`. The schedule called for Cinderwright/Copper.

| 2026 calendar check against fresh unlocks | Different deck | Different stake | Either or both |
|---|---:|---:|---:|
| Classic Daily | 245 | 104 | **284 / 365** |
| Grimoire Daily | 231 | 104 | **276 / 365** |

Each row tests the full calendar with fresh unlocks held constant. The counts describe the schedule. They do not represent affected players.

Give each profile independent campaign and Daily saves, including separate tracking, and make the Daily content pool independent of campaign unlocks. Include [Familiars](../engine.js#L1817) and [vouchers](../engine.js#L1896) in that rule on launch, save and [resume](../progression.js#L523). Show the actual challenge before entry, then separate **Retry Daily** and **New campaign**. Verify that a fresh and a veteran profile taking identical actions get identical draws and offers, and that returning to the campaign restores the same state with no extra abandonment.

### 5. Give returning players a plan

**At the shop.** Small Blind targets rise from 300 to 800 to 2,000 to 5,000 over the first four antes. The Kings that cleared the first Big Blind in one play would need three plays at the same strength to clear the Ante 3 Small Blind. The [blind chooser](../panels.js#L1735) previews the boss well. Repeat the next known target and relevant rule where the player spends money. On hover or mobile inspection, show the trade-off. “Buy Egg for $6 · $10 → $4 · interest $2 → $0 if cash holds.” Respect modifiers and show an estimate. [Targets](../engine.js#L126) · [Interest](../engine.js#L1590) · [Shop](../panels.js#L1593)

**At the parlor.** Reaching Ante 2 opens two decks. Ante 3 opens two more and **14 of the 20 campaign challenges** at once. The [unlock notifications](../table.js#L223) cover Familiars, skins and sets. Challenges and the full Grimoire campaign sit under [Run options](../panels.js#L1007), while the lobby’s Trials button leads to [separate puzzles](../panels.js#L1088). Show one relevant unlock on the verdict and keep it visible in the parlor until tried or dismissed. Keep all earned options available. [Deck gates](../catalog.js#L49) · [Challenge gates](../catalog.js#L211)

**For variety.** Give the game’s own magic an earlier invitation. After a player experiments with spells, feature an optional Grimoire run with a [recipe clue](../grimoire.js#L172). The [Ferryman](../ferryman.js#L26) has a single 10% visit roll split between the final two antes. A practice encounter with Borrowed Tomorrows could show the cost of taking a future card while keeping the campaign encounter rare. Test discovery before expanding the content pool.

## What comparable games do

These sources document design choices. They do not establish a retention lift for Card Wizard.

| Game | Relevant design choice | Lesson for Card Wizard |
|---|---|---|
| **Balatro** | [Patch 1.0.1f](https://store.steampowered.com/news/app/2379780/view/4208127528883891675) guaranteed a first-shop Buffoon Pack. [LocalThunk’s explanation via Game Maker’s Toolkit](https://gmtk.substack.com/p/balatros-cursed-design-problem) describes the suspense of letting the build run before learning the result. | The Egg already ensures access. Make it discoverable and explain triggers after scoring. Preserve uncertainty before the play. |
| **Slay the Spire** | [Mega Crit’s account of enemy intent](https://arstechnica.com/video/watch/war-stories-slay-the-spire-war-stories/?c=series) explains how a compact signal makes a counterplay possible. Its [Daily Climb announcement](https://store.steampowered.com/news/posts/?appids=646570&enddate=1520630355&feed=steam_community_announcements) emphasizes comparable choices from the same seed. | Bring the next threat to the shop and verify Daily parity across different profiles. |
| **Monster Train** | [Shiny Shoe describes](https://store.steampowered.com/app/1102190/Monster_Train/) early boss previews, clan-specific card unlocks, personal records and modified daily runs. | Tie a deck record to a specific next challenge. Let players compare their own results before building leaderboards. |
| **Wildfrost** | [Snowdwell expands between expeditions](https://www.wildfrostgame.com/), making newly available cards, events and challenges visible. | Use one changing space in the existing parlor to show what the last run opened. |
| **Hades** | [Greg Kasavin describes](https://www.gameshub.com/news/features/hades-greg-kasavin-breaks-down-supergiants-unique-approach-to-narrative-262459-2193/) characters reacting to specific player behavior across deaths. | Let the parlor cat remember a real event. “Those Kings hit 720. Want a deck with more royals?” Use only when the deck is available. |

## How to tell if it helps

The [local history](../daily-run.js#L630) records completed runs and [career stats](../progression.js#L8) accumulate counts. The repo supplied no player cohort data. A simulated clear rate, session length and the number of players who return answer different questions.

1. **Repair correctness first.** Cover the three-club case, multi-hand celebration, non-Familiar purchase, Daily parity and save preservation with regression tests. Avoid deliberately exposing a group to misleading odds or overwritten saves.
2. **Observe first-time players.** Include poker novices and deckbuilder veterans. Before prompting, watch what they discard. After the first powered-up hand ask “What caused that score?” After defeat ask “What would you try next?” Record whether they can demonstrate the answer.
3. **Test one change at a time.** Compare the corrected baseline with the contextual discard hint, then the payout explanation, then the optional verdict action. Use consistent per-profile assignment. With a small audience, report counts and observed mistakes instead of declaring a winner from a few sessions.

| Question | Primary measure | Watch alongside it |
|---|---|---|
| Do beginners reach the first build decision? | Share of new standard campaign starters who equip a Familiar and play another hand in run one | First shop reached, first discard, counter and pack offers, purchases, time to first play, variety of hand types |
| Does a loss create a new idea? | Share of first campaign losses followed by a scored hand in a new campaign within 10 minutes | Trial starts and solves tracked separately, next-run first boss clears, voluntary exits |
| Do players come back? | Of first-time players with enough follow-up, share who play a hand on local day 1 and separately on day 7 after first play | Campaign resumes, new runs, Daily participation, mode switches and abandonment separately |

In opt-in playtest logs, group players by experience and separate the modes. Compare how often players take each item with how often they see it, following [Mega Crit’s approach to card decisions](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder).

[Andersen and colleagues’ study of more than 45,000 players](https://grail.cs.washington.edu/wp-content/uploads/2015/08/andersen2012tio.pdf#page=8) found that contextual tutorials improved progress in their most complex game, while return-rate effects varied. Check actual returns before expanding the tutorial.

## Reproduce the checks

From the repo root run `node design/retention-audit.cjs`. The [audit script](retention-audit.cjs) uses in-memory state, with no dependencies beyond Node and the game. For each of `CW-AUDIT-0` through `CW-AUDIT-1999`, it starts a fresh Arcane/Ember Small Blind without skips, checks all five-card subsets and verifies the played score against the engine. Ties use the first ascending selection mask. The redraw policy keeps the largest suit group and replaces up to five other cards when the best score is below the lesser of 120 and the remaining target. Ties follow the engine’s suit order. I chose 120 as a test threshold. The simulation covers the opening only. Later progression findings come from code and isolated state checks.
