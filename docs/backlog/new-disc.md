# The new disc

**Status: Draft.** Four questions are open, at the bottom.

## What the player sees

A game begins in the Reasonable Sea, which is now on the rim, on the high side of a tilted disc. The
edge is in sight and clearly marked. Twelve seas ring the rim, eight lie in the deep, four are near the
hub and one is the hub. The water runs downhill to the far side, so going out is easy and coming home is
slow. Either way round, each sea is harder than the last until the one opposite.

## Why

Everything planned since 2026-12-30 stands on this shape: the voyage round the rim, the warlords, the
factions and each sea's story.

## Canon

G1 to G6, O1, O2, O2a, P2, P3, P6. PRD sections 3, 6 and 11 say otherwise in places: canon wins, and this work
brings them into line.

## Decided

- **Layout.** The generator makes it and it is frozen, as now. The Reasonable Sea keeps its eight islands,
  names, contacts, sites and ports. Other seas get eight to ten.
- **Places.** The Audible Edge is three seas from Arcadia on one side. The Place It Breathes Out is
  opposite. The remaining rim names come from `REGION_NAMES.rim`.
- **Distance.** Three to five minutes from shore to shore at normal speed, going out, in the smallest ship
  meant for the crossing. A skiff makes about 126 units a second at best and seas are about 8,200 units
  apart now, so the disc grows several times over. Check the world view, weather and frame time at the
  new size.
- **Depth.** Shallow round the rim seas, deepest in the middle, shallow again near the hub. Today it is
  the other way: `depths.ts` puts the ocean at the rim.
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

## Open

1. How many islands a deep sea has.
2. What lets a ship make each crossing on the rim.
3. What the seas nobody has written yet are like to visit.
4. How safe the Reasonable Sea is.
