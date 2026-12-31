# The new disc

**Status: Done,** built 2026-12-31 (T-N01 to T-N07). Interviewed 2026-12-30. Evan still has it to play
(`BLOCKED.md`).

## What the player sees

A game begins in the Reasonable Sea, which is now on the rim, on the high side of a tilted disc. The
edge is in sight and clearly marked. Twelve seas ring the rim, eight lie in the deep, four are near the
hub and one is the hub. The water runs downhill to the far side, so going out is easy and coming home is
slow. Either way round, each sea is harder than the last until the one opposite.

## Why

Everything planned since 2026-12-30 stands on this shape: the voyage round the rim, the warlords, the
factions and each sea's story.

## Canon

G1 to G6, O1, O2, O2a, O2b, P2, P3, P6. PRD sections 3, 6 and 11 say otherwise in places: canon wins, and this work
brings them into line.

## Decided

- **Layout.** The generator makes it and it is frozen, as now. The Reasonable Sea keeps its eight islands,
  names, contacts, sites and ports. Other rim seas and the inner seas get eight to ten, the deep seas one
  or two.
- **Places.** The Audible Edge is three seas from Arcadia, widdershins (Evan, 2026-12-31). The Place It Breathes Out is
  opposite. The remaining rim names come from `REGION_NAMES.rim`.
- **Distance.** Three to five minutes from shore to shore at normal speed, going out, in the smallest ship
  meant for the crossing. A skiff makes about 126 units a second at best and seas are about 8,200 units
  apart now, so the disc grows several times over. Check the world view, weather and frame time at the
  new size.
- **Depth.** Shallow round the rim seas, deepest in the middle, shallow again near the hub. Today it is
  the other way: `depths.ts` puts the ocean at the rim.
- **Crossings.** O2b, on the rim. It takes the place of what a hull may sail by its `draft` there. Falling
  short wears the hull and slows the ship by how much it is short, as `TOO_DEEP` does now. The page for a
  ship and the line on the chart say what a crossing needs before anybody sets out.
- **Seas nobody has written.** They can be reached, traded in, gathered in and fought in. Their islands are
  plain: no contacts and no conflict.
- **The Reasonable Sea is safe** (P2). No pirates, storms or hostile ships. The first fight comes one sea
  out, so the lessons about muskets have to say that they are for the voyage.
- **Until there is a pilot** (G5a), the deep is open to a frigate, so that it can be tested.
- **Current.** Runs from the spring at the Reasonable Sea down to the far side, where most of it goes over.
  Today it runs outward from the hub, evenly.
- **Danger.** By distance from Arcadia. Today it goes by `ring`, which 30 or so files read: boats, events,
  sites, trades, ports, tales, beasts. Give a sea a difficulty of its own and read that.
- **Saves.** Evan starts again (2026-12-30: "Drop the old saved games"). Refuse older saves with a plain
  message, and delete the migrations, their fixtures and their tests. Start the save format afresh, and
  keep the rule that later changes migrate.

## Out of scope

Each has an entry of its own later. Until then the present rules stay.

- The story, conflict and contacts of any sea but the Reasonable Sea.
- Warlords, their blessing and the pilot.
- Claims against colonies, capitals, and what defeating a faction does. The hub stays as it is.
- The nobles as a power.
- The HUD.

## Done when

- A new game starts in the Reasonable Sea with its eight islands and contacts as they were.
- Tests hold the canon that can be measured: the count of seas in each ring, islands in each sea, depth by
  ring, difficulty by distance and the same both ways round, the two named seas in their places, and
  crossing times.
- A bot sails from Arcadia to the next sea each way and back.
- The full checks pass once before the merge.

## Stages

All on the branch `new-disc`, one Codex job at a time. Claude checks and reviews each before the next
begins, and Evan gets one pull request at the end. Tasks are T-N01 to T-N06 in `TASKS.md`.

1. **Saves start afresh.** No change to what a new game plays like.
2. **Difficulty.** Every sea has one, and the rules read it in place of `ring`. Still the old disc.
3. **The land.** The generator, the new size, Arcadia moved whole, depth, current, and the freeze.
4. **The water.** Crossings, the frigate in the deep, the safe home sea and its following wind.
5. **The views.** World and local views, weather and frame time at the new size.
6. **The voyage.** The bot's crossings, the lessons' words, the PRD and the whole suite.

## Sizes to start from

Measured 2026-12-31: over a whole crossing, with the wind as it comes and tacking where it must, a skiff
makes about 73 units a second good, not its best of 126. A crossing's middle time has to be three to five
minutes in the smallest ship meant for it, so start from these and move them until the pilot's times fit.

| | From the centre | Seas |
|---|---|---|
| Edge | 52,000 | |
| Rim | 47,000 | 12 |
| Deep | 30,000 | 8 |
| Inner | 14,500 | 4 |

The Reasonable Sea is at the top of the chart, the high side. The current is close to nothing there and
grows to about 14 units a second at the far side. The pull at the edge stays, all the way round, weakest by
Arcadia, and no wider in units than it is now.

## Readings

An agent's, made to get from the canon to numbers. Evan to confirm them in play.

- **Difficulty bands.** The three sets of numbers there are now stay. A rim sea one or two from Arcadia uses
  the easy set, three or four the middle one, five or six the hard one. The deep and the inner seas use the
  hard one, since they come later (O3, O4).
- **Who sits where.** The Bureau, the Company and the Attendants begin in an inner sea each (G6), and the
  Unmoored on the far rim (P5, P6). The fourth inner sea waits for the nobles.
- **Engines.** P3 has steam and solar going on sale after the Reasonable Sea. Today they are free at home.
  That changes what things cost, and nobody has settled it, so it stays as it is and is Evan's to answer.
