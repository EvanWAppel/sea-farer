# What opens the water

**Status: Done,** built on the night of 2026-12-31 (8c4bdd8, D-151). Evan still has it to play. Evan settled it on 2027-01-01. Build it after [the new disc](new-disc.md) and [Ur-Gamesh](ur-gamesh.md), which
are done, and before [Stopovers](stopovers.md), which rely on it. It is the first piece of a larger plan for how the player moves round
the map. The rest of that plan is still being interviewed.

## What the player sees

The chart says what each crossing will do to this ship before she sets out: she is fit for it, she will be battered, or she will be
turned back. If she is two or more steps too weak the sea puts her back where she started. She is never kept from sailing home.

Arcadia sells sails and nothing else to drive a ship. The first engine is one sea out. Whoever sells a ship, an engine or a fitting
out there asks what level the player is, and the price tag says so.

## Why

Evan, 2027-01-01: "Purchases in the game are important, relevant to the level of the player, and geographically limiting."

Today three things undo that. A hopeless ship may try any crossing and often sinks. The first engine is free at home. Anything sold at
sea needs only the coin.

## Canon

- **Changes** O2b (turned back, and the way home) and P3 (Arcadia sells only sails).
- **Adds** O2c (levels for what is sold at sea).
- **Touches** O1, O2, O2a, O3, P2, P4, G5a, H1. None of them changes.

## Decided

- **One step too weak: battered,** as now.
- **Two or more steps too weak: put back where she started.**
- **Everything sold at sea needs a level,** except the nuclear engine. A ship won in a fight needs none.
- **Arcadia gives away no engines.** It sells only sails. Steam is one sea out.

## Settled while drafting

Small gaps Claude filled. Evan can overrule any of them. Every number is provisional and belongs in `src/content`.

### Turned back

- **Outward only.** Outward is away from Arcadia, into the harder of the two seas. The sea opposite Arcadia is the harder end of both its
  crossings.
- **The way home is never refused,** however weak the ship (Evan agreed, 2027-01-01). She is battered, but that battering stops short of sinking her. Storms, rocks and guns
  still can. Without this, somebody who loses a good ship far out and washes up in a skiff could never leave.
- **What it costs.** She is put in safe water off the shore she left, facing it, with the hull no worse than when she entered the rough water. It takes
  half a day. Nothing and nobody aboard is lost.
- **A ship that turns round** partway may always go back to the shore she left, whichever side that is.
- **If she becomes two steps too weak partway,** she may go back to the shore she left or on toward home.
- **At a stopover** the same holds. She may always leave toward the easier sea. Going outward she is turned back to the stopover.
- **Every ship of the player's** follows this, whoever commands her. A claimed island's trade boat is exempt (O2b). Other people's ships sail as they do
  today.
- **The ocean is unchanged.** It still needs a frigate (O2a).

### Levels

- **What needs one:** ships, engines and fittings, tar included. Goods, fuel, provisions, repairs and hired hands don't.
- **The tag** says "Needs level 3" beside the price, before the player tries to buy. The seller still talks to them.
- **Something the player's own workshop can make** needs the same level from a seller as it does there.
- **Something only a seller has** goes by how far out the sea is, until Evan balances it:

| Seas out from Arcadia | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Level | 2 | 3 | 5 | 5 | 6 | 7 |

- **In Ur-Gamesh,** the only sea built that sells any: Ennan's steam engine needs level 2, Temmet's sloop level 3 and his tar level 2.
- **Every later sea follows the rule** without its entry being changed. Where an entry says that something takes no level, only the nuclear engine in
  [The Afterglow](afterglow.md) still does.
- **What the player already owns** is theirs, whatever its level.
- **The other way to a nuclear engine,** from a part found in a relic or at the hub, keeps its level and its shipyard.

### Engines

- **No harbour in the Reasonable Sea fits an engine,** home and its shipyard included. Home goes on building hulls, all of them under sail, and
  its ready-made skiff comes under sail too. It still mends and fuels any engine, and will take one out for sails.
- **The free first engine goes,** and so does the choice of steam or solar that came with it.
- **The player's own harbours farther out** can fit steam from the first sea and solar from the second, at the levels they need today.
  Diesel, and the nuclear part, need a shipyard as well, as today, so that yard has to be outside the Reasonable Sea. This keeps every engine within
  reach while the seas that will sell it aren't built.
- **Washing up** is under sail.
- **Games already begun** keep every engine they have, fitted or on a queue. An unused free engine lapses.

## Nobody gets stuck

Worked out from the ratings in the game on 2027-01-01, not from playing it.

| Where | Why the player can go on |
|---|---|
| At home with a skiff and no coin | A skiff under sail is one step short of the first crossing, so she may try it |
| The second and third crossings with no engine at all | A sloop matches the second. With iron strakes or tar she matches the third |
| The fourth and fifth | A sloop with tar or strakes matches the fourth with steam, and the fifth with diesel |
| The sixth, on the far side | A brig with diesel and strakes matches it |
| Washed up in a skiff anywhere on the rim | The way home is open |
| Too low a level | Sailing, gathering and trading at home all raise it |

The third and fourth rows need a claimed island outside the Reasonable Sea, and a shipyard on one for diesel and the brig, until the seas that will
sell those are built.

## Words

Plain, for the chart and the ship page: "She is fit for this crossing." / "She is one step short. She will be battered." / "She is too weak. The sea will
turn her back." / "Needs level 3."

The log, when she is turned back (Claude's drafts, for Evan's edit):

- "We went at it twice. The sea picked us up and put us back, like a cat off a fucking table."
- "Same beach. Same gull. He's pretending he didn't see."

## Notes for whoever builds it

From reading the code on 2027-01-01, not from trying it.

- The rating is in `src/sim/waterway.ts`, the battering in `src/sim/deeps.ts` and its numbers in `ROUGH` in `src/content/tuning.ts`. The
  loss for several steps short is more than a whole hull, so the way home needs its own limit.
- Which shore she left has to be remembered, which changes the saved game: bump the version and add a migration. So does dropping
  `firstDrive`, if it is dropped.
- Engines come from home in three places: `firstDrive` and `barToRefit` in `src/sim/refits.ts`, and `buySkiff` in `src/sim/fleet.ts`. `src/sim/loss.ts` picks what the player
  washes up with.
- Plotted courses ask whether a ship can reach a place by her rating. They should allow one step short with a warning, as the helm does, and the way home always.
- The bot in `src/bot` may count on an engine from home.
- Bring PRD §6 (Rigs, Power, its table, and the line about buying a ship bypassing the building level), §1 and §12 into line.
- It settles the question in `BLOCKED.md` about when steam and solar go on sale.

## Out of scope

- New sellers. Bev in [Greenwood](greenwood.md) and Dunmore in [The Bleeding Edge](bleeding-edge.md) sell brigs, diesel and frigates when those seas are built.
- Any change of price.
- [How the deep is reached](reaching-the-deep.md), and [the inner seas](breaking-in.md) after it.
- The [leviathan in eight parts](leviathan-parts.md).
- [Things from one sea that work in another](things-between-seas.md), people who turn up again, and the hub.
- Rides on other people's boats.

## Done when

- Tests hold, for every ship and every crossing outward: fit is unharmed by it, one step short is battered, two or more is put back in the sea
  she left with her hull, cargo and crew as they were.
- Tests hold that a skiff under sail with a nearly spent hull gets home from every rim sea in fair weather, both ways round.
- A ship turned round partway gets back to the shore she left.
- The chart says which of the three will happen before she sets out, and it is what happens.
- No harbour in the Reasonable Sea offers an engine, free or otherwise, in a new game or an old one.
- Ennan and Temmet show the level they need, refuse a player below it and sell to one at it. A captured ship is never refused.
- A game begun before this opens with its engines, and can be saved and opened again.
- Evan has been turned back once and bought an engine from Ennan.
