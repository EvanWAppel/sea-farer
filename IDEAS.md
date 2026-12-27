# IDEAS: proposals, not approved work

**Every AI agent: check with Evan and get his go-ahead before implementing any idea in this file.** Nothing here is approved work. Only Evan changes a Status line.

## Night of 2026-12-26

### I-001 · Something for them to stop for
- **Status:** proposed
- **Fits:** M3, T-301 and T-302
- **The idea:** Goods thrown overboard float for a while and drift with the current. A pirate chasing you may stop to collect them, depending on what they are worth. You choose what to give up, and when: too early and the pirate has time to resume the chase, too late and it is already alongside. Being lighter also makes you faster.
- **Why:** It gives an unarmed or damaged boat a choice besides fighting or outrunning once a chase is on, and makes the hold matter during a chase.
- **How:** `jettison` in `src/sim/game.ts` destroys goods today. It would create a floating bundle in the game state (`src/sim/state.ts`), moved by `currentAt` in `src/sim/fields.ts`. The ship card (`src/ui/ShipCard.tsx`) throws one unit at a time, so goods dropped close together should join one bundle. The M3 boat behaviour weighs a bundle against the chase. Goods have a weight but no price until T-310, so worth needs either that task first or a stand-in number. Bundles are drawn in `src/render/chart.ts`; numbers go in `src/content/tuning.ts` and words in `src/content/text.ts`. The save version goes up, with a migration in `src/sim/save.ts`.
- **Size:** medium, once T-301 exists
- **Risks and questions:** Cheap goods must not work every time. Can you pick your own goods back up? (PRD §14 turned down sail-over pickup for gathering.) Should traders collect them too?
- **Done when:** in a seeded test, a pirate leaves the chase for a valuable bundle and ignores a worthless one, and an uncollected bundle disappears after its set time.
- **Challenges:** none

### I-002 · Leave it with the island
- **Status:** proposed
- **Fits:** M4, T-403 and T-404
- **The idea:** A strange trade can be left at an island you hold instead of being settled. The island then has both sides of it. The assigned gull gives earlier warning of raids, but upsets the residents a little each day. The passenger keeps the place calm and doubles the supplies it uses. You are rid of the problem at sea and have given it to a place you must look after.
- **Why:** It links M2's strange trades to territory, makes holdings differ from each other, and turns a nuisance into something you might go looking for.
- **How:** Add island effects beside the ship effects in `src/content/trades.ts`, a command in `src/sim/state.ts`, and the hand-over in `src/sim/trades.ts`. M4's stability rules read the effects. Some trades end by themselves today: the gull after 4 days, the passenger on reaching its island. Leaving one ashore has to stop that, or the island's effects vanish within days. Start with three trades. The save version goes up, with a migration in `src/sim/save.ts`.
- **Size:** medium, once T-403 and T-404 exist
- **Risks and questions:** One trade per island, or several? Can you take one back? `strike` skips trades you hold, and you can hold three at most, so does one left ashore still count?
- **Done when:** tests show that leaving a trade removes its effect from the ship, applies both its island effects, outlasts its old ending, survives save and load, and is refused at an island you don't hold.
- **Challenges:** none

### I-003 · The wreck is yours
- **Status:** proposed
- **Fits:** M2 follow-up, and T-308 in M3
- **The idea:** When your boat sinks, it becomes a wreck on the chart holding part of its cargo for a few days. You wash up at home as now (the nearest port from M3), then decide whether to go back in a basic boat for what is left. Going over the rim still loses everything.
- **Why:** A loss becomes a decision instead of only a reset, and the wreck marks where it happened.
- **How:** `lose` in `src/sim/game.ts` would add a special site before replacing the ship. Sites (`src/sim/sites.ts`) hold one kind of good and regrow in `passSites`, so this one needs its own cargo and no regrowth. There is already an ordinary `wreck` site that gives salvage, so yours needs its own kind, with words in `src/content/sites.ts` and a mark in `src/render/marks.ts`. `siteById` looks sites up by position, so a finished wreck should be marked spent, not removed. Sites in the hub region are refused by `src/sim/save.ts` and throw in `ringOf`, so sinking there needs a rule of its own. The save version goes up, with a migration.
- **Size:** medium
- **Risks and questions:** It softens losing. What share survives: a third? Should fitted gear stay lost? Does working your own wreck make it uneasy, as other sites do? In M3, does the winner of a fight take it first?
- **Done when:** tests show that sinking leaves one wreck with the set share of cargo, that it never regrows, that it expires on time, that sinking in the hub region still saves and loads, and that the rim leaves none.
- **Challenges:** PRD §7 ("ship and cargo are gone") and the matching choice in §14; D-014 also reasons from losing everything aboard. Gained: a reason to sail back out after a loss. Lost: some of the sting, and the simplicity of a clean loss.
