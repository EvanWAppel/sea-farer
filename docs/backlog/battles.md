# Battles that do what you meant

**Status: Done,** built on the night of 2026-12-31 (8d1fb6b, D-150). Evan still has it to play. Interviewed 2026-12-31. It needs nothing else, and nothing else waits for it. Build the firing first, then
do the review.

## What the player sees

They sail into place and end the turn, and the guns go off. The button told them so: "Fire and end the turn". Everything
aboard that points the right way fires at once, and it is plain afterwards who came off worse.

## Why

Evan, 2026-12-31: "I select using the guns and then end my turn and my guns dont fire. We can do that better." Choosing Guns only
chose which weapon the two "Fire at" orders meant. Ending the turn without one of them wasted the shot, and the button warned
about unused moves but not about that.

## Canon

No rule covers it. It changes PRD §8, where firing is one weapon a turn.

## Decided

Evan, 2026-12-31:

- **Ending the turn fires,** if the ship has done nothing else that turn and something bears. The button says what it is about to do.
  The player can still fire earlier in the turn.
- **Everything that bears fires together:** muskets, side guns and the bow chaser. It is still one action, so a ship fires, or
  boards, or braces, or mends.
- **It must be plain who is winning.** It is the other thing that has bothered Evan in fights.
- **Then a review.** Somebody plays fights of every size, writes down what confuses or drags, and brings Evan a short list
  of proposals. Nothing on it is built until Evan chooses.

## Settled while drafting

Small gaps Claude filled. Evan can overrule any of them.

- With everything firing together there is no weapon left to choose, so those buttons go. The player chooses what to fire at:
  **the sails** (or the engine), or **the ship**, which is the hull for guns and the crew for muskets. A chaser does either.
- The choice stays until it is changed, for each ship. It starts at the ship.
- The button reads "Fire at the ship and end the turn", with the chances and the damage that the order itself shows.
  When nothing bears, it says why and only ends the turn.
- **Hold fire** is a choice beside the other two, for a player who wants to end a turn quietly.
- Ending the turn never fires once the ship has boarded, braced, mended or fired.
- The arcs on the map show every weapon that bears, from where the ship is or would be.
- **The same rules for everybody:** enemies, the player's other ships and the computer that plays for captains.
- Fights are balanced again with `pnpm fights`, and a ship's rough strength is fitted again, so that the warning before a fight is still
  true. A first fight in a skiff stays as hard as it is now: it has one weapon, so nothing changes there.
- **Who is winning** is shown by what each side has left, side by side, and in words: "You're ahead", "Even" or "You're losing".
  It is reckoned from the same strength that the player sees before a fight. After each volley both sides show what they just lost.

## Out of scope

- Boarding, bracing, mending, running away and the prizes afterwards, until the review says something about them.
- New weapons.
- Anything the review proposes.

## Done when

- A player who sails into place and ends the turn fires everything that bears, at what they last chose to fire at.
- The button always says truly whether ending the turn will fire, and why not if it won't.
- Hold fire, and a turn already spent, never fire.
- Enemies and captains follow the same rules, and `pnpm fights` shows that equal ships still win about half the time each.
- A player can tell who is winning at a glance, without relying on color, and a screen reader says it once a round.
- A fight saved halfway opens and carries on.
- Evan has the review's list, and has fought somebody.
