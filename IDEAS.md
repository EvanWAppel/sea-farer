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

## Night of 2026-12-27

Written against M9 as merged. The open Home Waters pull request (#12) was read too, and nothing here repeats it.

### I-004 · Terms, while there is still a ship to discuss
- **Status:** proposed
- **Fits:** M3 follow-up, T-305 and T-308
- **The idea:** In a fight, you can spend an action calling on a ship to give up, on the promise that it sails away afterwards. The captain names what it would take: their coin, or the coin and the cargo. The worse their chances look to them, the more they agree to. Accept, and the fight with that ship is over at once, with everyone left on both sides still standing. Hold out for the ship itself and you fight on, as now.
- **Why:** Today a crew gives up only when a fifth of it is left, so a fight that is plainly won still has to be ground out, and costs hands and repairs. This makes stopping early a real decision: a smaller prize now, or a bigger one that may shoot back.
- **How:** Demanding coin before a fight already exists (`demand` in `src/sim/meeting.ts`); this is for once it has started. A new act in `BattleAct` (`src/sim/state.ts`), handled by `fight` in `src/sim/battle.ts`. The answer comes from `strengthOf` for each side, with the lines drawn in `src/content/battle.ts` beside `STRIKE`. As with the powers (D-037), there are no dice, and the screen shows what they would say before you ask. Accepting marks the ship `struck`, and `takeSpoils` then allows only what was agreed. The button goes in `src/ui/battle/Orders.tsx` and the words in `src/content/fight-words.ts`. The agreement is kept in the battle, so the save version goes up, with a check in `src/sim/faults.ts`.
- **Size:** medium
- **Risks and questions:** Too generous, and robbing people gets safer than trading with them. Should pirates and raiders ever accept? Can a losing ship offer first? Should a power think better of you for keeping your word?
- **Done when:** tests show that a ship far behind accepts, that one ahead refuses, that the answer shown beforehand is always the answer given, that an agreed ship can't be sunk or taken, and that `pnpm fights` still gives even sides about even odds.
- **Challenges:** none

### I-005 · They have put in a transfer request
- **Status:** proposed
- **Fits:** M4 and M6 follow-up, T-401 and T-603
- **The idea:** People on another power's islands can see how yours are run. When a badly guarded island of theirs lies near a region of yours that has been calm for a while, it may ask to be transferred. The form is in order. Accept, and it is yours with no fight, but you must supply and guard it from that day, and its old owner takes it badly. Decline, and the owner hears that you did, and thinks a little better of you.
- **Why:** It pays for looking after what you hold, which is a design pillar, with something other than coin. It also speaks to the question in `BLOCKED.md` about whether reaching 12 regions should need a war: this would be a slow way there without one.
- **How:** Once a day, look through `game.domains` for islands within reach of a region the player controls (`controls` in `src/sim/regions.ts`) where every holding is `calm`, and whose `strength` is under `usualOn` (`src/sim/fleets.ts`). Keep one open request in the game state, with a day it lapses. Accepting calls `takeIsland` in `src/sim/holdings.ts`, which already removes the old owner, and moves opinion with `please` in `src/sim/dealings.ts`. The request shows on the empire screen (`src/ui/empire/Empire.tsx`), with words in `src/content/empire-words.ts`. The save version goes up, with a migration.
- **Size:** medium
- **Risks and questions:** Too often, and nobody needs to fight. Should a pact rule it out, as it does an attack? Should a power's seat ever ask? Could your own neglected islands ask to join somebody else?
- **Done when:** tests show that only a poorly guarded island near a calm region asks, that one request is open at a time, that both answers move the owner's opinion the right way, and that a request survives save and load. `pnpm campaign` reports how many regions are won with and without it.
- **Challenges:** no numbered decision. It does change a rule in `src/sim/holdings.ts`, that nobody comes to an agreement about somebody else's island. Gained: a peaceful way to grow once free land runs out. Lost: some of the reason to go to war.

### I-006 · One item, large
- **Status:** proposed
- **Fits:** M5 follow-up, T-507
- **The idea:** Now and then a port has one thing to send somewhere and nothing big enough to send it in: a bell, a staircase, a lighthouse lamp that is still on. It is too heavy for a sloop and travels in one piece. You agree a destination, a day and a fee, half of it on loading. While it is aboard, it does something to the ship, a little good and a little bad, as a strange trade does. The bell can be heard, so pirates find you sooner and so do traders.
- **Why:** `BLOCKED.md` asks what a brig's hold is for, since the best trading trips fill only about 26 of it. This is a job that only a big hold can do, and a slow, valuable, awkward passage to plan.
- **How:** Orders live in the game state and are offered by free ports, beside `src/sim/market.ts`. The item isn't one of the `Goods`, so its weight must be added wherever `weightOf(ship.hold)` stands for the load, starting with `capacity`, `roomFor` and `loadOf` in `src/sim/cargo.ts`. Its effects reuse `Effects` from `src/content/trades.ts` through `effectsOf`. The items and their words get a content file of their own. The save version goes up, with a migration and a check in `src/sim/faults.ts`.
- **Size:** large. A first version with one item and no effects would be medium
- **Risks and questions:** The fee has to beat ordinary trading without becoming the only thing worth doing. What happens to goodwill if it is late, or at the bottom of the sea? Can it be thrown overboard? Can a captain carry one?
- **Done when:** tests show that a sloop is refused and a brig isn't, that the item slows the ship by its weight, that arriving on time pays and arriving late pays less, and that losing the ship loses the item. A bot run shows a brig earning more a day with orders than without.
- **Challenges:** D-039 tried ports that deal in bulk and dropped them, because they doubled what a skiff could earn and gave a brig almost nothing. This is one heavy item at a time, which a skiff can't lift. Gained: a reason to own a brig. Lost: some simplicity in how cargo is counted.
