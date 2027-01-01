# Claiming an island

**Status: Done,** built 2026-12-31 (T-C01), but for the boat and the link (D-145). Interviewed 2026-12-31. Build it after [the new disc](new-disc.md) and before the seas, which
all use it.

## What the player sees

Every island's contact has a small, odd problem. Settle it and the island is the player's. A player who can't be
bothered can buy the place outright, for a lot more than the problem would cost. One who would rather not ask can
take it by force, and the contact looks the worse for wear ever after.

When the player holds every island in a sea but the ruler's, the sea's conflict comes to a head. Settling it hands
over the last one.

## Why

An island is worth more when the player remembers how they got it. It gives a peaceful player something to do
besides pay, and it makes them meet everybody before the sea's big choice.

## Canon

- **Touches** H1, H4, O7, P1.
- **Adds H6,** how an island is claimed, and says in O1a when a sea's conflict comes to a head.

PRD §8 says otherwise in places: canon wins, and this work brings it into line.

## Decided

- **Three ways to claim.** Settle the problem, buy the island, or take it by force.
- **Buying is the backup,** for a player who doesn't want to do the task.
- **Force** leaves the contact looking worse for wear.
- **All three count** toward the sea's conflict.
- **The conflict** comes to a head at every island but the ruler's. This replaces the three islands that Tena,
  Kopekiya and Greenwood used to wait for.

## Settled while drafting

Small gaps Claude filled. Evan can overrule any of them.

- However an island is claimed, it brings its boat and its link to [the trade network](trade-network.md).
- Once an island is bought or taken, its contact stops asking about the problem, except in [Greenwood](greenwood.md).
- After force the contact has a portrait to match, with bruises and a bandage or two, and is wary of the player. The island
  is harder to keep happy.
- A problem can't be failed for good. The player can leave it and come back.
- An island that is lost can be had again by buying it or by force. A problem that has been settled stays settled.
- If an island is lost after the conflict has come to a head, the choice stays open.
- An island in a sea nobody has written yet has no contact, so it is claimed as it is now.
- Prices and how much harder a taken island is to keep happy are start values, in `src/content`.

## Out of scope

- The problems themselves. Each sea's entry has its own.
- The Reasonable Sea, which gets an entry of its own.
- Colonies and capitals (H2, H3).

## Done when

- An island with a problem can be claimed by settling it, by buying it or by force, and each brings the boat and the link.
- Buying costs plainly more than settling the problem does.
- After force the contact's portrait shows it, there and on the island page.
- A sea's conflict comes to a head at the last island but the ruler's, however the others were claimed, and not before.
- Everything above survives save and load.
- Evan has played it.
