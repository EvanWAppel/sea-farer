# Stopovers

**Status: Done,** built on the night of 2026-12-31 (9296cd4, D-154). Evan still has it to play. Evan chose the layout on 2026-12-31. Build it after [the new disc](new-disc.md) and [claiming an island](claiming.md).
It puts the islands on the map and nothing more. Each culture gets an entry of its own, one interview at a time.

## What the player sees

Partway across some crossings there is land. It is a small cluster of three or four islands, where a battered ship can stop
and mend. The next sea is no nearer than it was, but there is less empty water in front of the ship at any one time.

Until its culture is written a stopover is plain, like any sea nobody has written: it can be reached, traded in, gathered in and
fought in, and has no contacts and no conflict.

## Why

Evan, 2026-12-31: the seas are "super distant", and "we can close in the distance by giving more ideas for island clusters".

## Canon

- **Adds G3d:** stopovers, which aren't seas.
- **Touches** G3a, G3c, G5a, H4, O2b, O3, O4, O5, O7. None of them changes.

## Decided

- **Eleven stopovers,** each halfway between two seas.

| Circle | Between |
|---|---|
| Rim, turnwise | The first and second seas (Ur-Gamesh and Mai Tai Town) |
| Rim, turnwise | The third and fourth (Greenwood and The Afterglow) |
| Rim, turnwise | The fourth and fifth (The Afterglow and The Small Hours) |
| Rim, turnwise | The fifth and the one opposite Arcadia (The Small Hours and The Place It Breathes Out) |
| Rim, widdershins | The first and second (Tena and Kopekiya) |
| Rim, widdershins | The third and fourth (The Bleeding Edge and The Neighbours) |
| Rim, widdershins | The fourth and fifth (The Neighbours and Blue Murder) |
| Inner | One between each pair of neighbouring inner seas, four in all |

- **Three or four islands each.**
- **None beside Arcadia, and none in the deep.**
- **They count toward nothing.** Not the twelve seas, the blessings, the eight deep seas or the factions.
- **No sea moves.** Every island, name, port and site already on the frozen planet stays where it is.

## Settled while drafting

Small gaps Claude filled. Evan can overrule any of them.

- **Roughness belongs to the gap** (Evan agreed, 2026-12-31). Both halves of a crossing keep that crossing's number (O2b), so a weak ship can't dodge it by
  stopping. Stopping halfway and going back costs about half the damage.
- **A ship that is much too weak can't reach one.** Evan agreed on 2026-12-31 that a ship two or more steps short of a crossing is put back where it
  started. That rule is built with [What opens the water](what-opens-the-water.md), which comes first, and isn't part of this work. With it, the
  stopover lies inside the crossing, so such a ship is turned back before it gets there. A ship one step short can still try, be battered, and mend at the
  stop. A ship that becomes too weak while it is at a stop can always go back to the easier of the two seas, so nobody is stranded.
- **Claims work here** as anywhere (H1, H4, H6). An island brings its boat and its link to the trade network.
- **Holding a stopover isn't controlling a sea.** It gives no sea's bonus, and doesn't count toward the twelve that open the hub in the
  game as built.
- **Difficulty** on the rim is that of the farther of its two seas. In the inner circle it is that of an inner sea.
- **No faction starts there,** and the four powers can't begin a game holding one.
- **Names** are placeholders from the generator until each culture is written. None uses the working names of the cultures, which Evan hasn't
  settled.
- **Games already begun** keep the planet they have. Stopovers are in new games only.

## Notes for whoever builds it

From reading the code on 2026-12-31, not from trying it.

- The frozen planet knows a place by its position in a list, and the rim seas' difficulty is worked out from theirs. Add the new regions
  and islands at the end of their lists.
- Running `pnpm freeze` afresh could move everything. Stopovers need adding to the planet as it is.
- About 36 source files read a region's `ring`. A stopover is a fourth kind beside rim, deep and inner, and each of those files needs to say what it
  does with one.
- `WIN.regions`, `controlled` and the accounts page count regions.
- `test/sim/world.test.ts` expects 25 regions.

## Out of scope

- Every culture, contact, conflict, look and thing to buy.
- The four empty deep seas, which also get cultures. They are on the map already.
- The rim gaps left empty: between the second and third seas each way, and between the fifth widdershins and the one opposite Arcadia.

## Done when

- A new game has eleven stopovers of three or four islands, in the gaps in the table and nowhere else.
- Tests hold that every island, port, site and name that was there before hasn't moved or changed, and that there are still twelve rim, eight
  deep and four inner seas.
- A matched ship sails each of the eleven crossings with a stop, and its two halves are timed and written in `docs/new-disc-survey.md`.
- Crossing a rim gap in a ship that falls short costs about the same with a stop as without.
- Holding every island of a stopover gives no bonus and doesn't bring the hub nearer.
- A game begun before this still opens, on the planet it had.
- Evan has sailed past one and stopped at another.
