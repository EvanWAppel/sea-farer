# The trade network

**Status: Done,** built on the night of 2026-12-31 (b4e6def, D-153). Evan still has it to play. Interviewed 2026-12-31. Build it after [the new disc](new-disc.md). It doesn't depend on
[Ur-Gamesh](ur-gamesh.md).

## What the player sees

They claim an island, and its boat asks where to trade. The nearest claimed island is suggested, and the
others are listed with their distances. They pick one, the boat sets off, and the island is on the network.

From then on everything the network holds can be used at any island on it. The player buys a collector and
its output joins the shared stock. They unload a full hold at the island they claimed last, and pay for a new
bench at home without going there. Claim by claim, the lines on the chart become a chain that reaches back to
Arcadia from several seas away.

## Why

Sailing home with every crate gets old a few seas out. The first part of the game is about exploring: the
player should be meeting the cultures of the rim, and the network lets them keep going.

## Canon

- **Touches** G2, G3c, O1, O6, H2, H3.
- **Changes H1.** Claims get collectors, improvements and their output. Colonies keep taxes, capitals and rival
  attacks.
- **Changes O7.** The second step is now a ship joining its island to the network. Flotillas, fleets and
  armadas keep their later jobs.
- **Changes O2b.** An island's boat on its trade route is exempt from the crossing.

PRD sections 5, 8 and 9 say otherwise in places: canon wins, and this work brings them into line.

## Decided

- **The link.** A claimed island's boat becomes its trade route at once. The player picks another claimed island
  or home. The nearest is suggested, so the easy choice builds a chain and home isn't every boat's port.
- **Distance is information only.** It is shown for each choice. Goods are shared at once, with no travel time.
- **One shared stock.** Any resource in it can be used at any connected island, for improvements there or on
  another connected island, home included.
- **Unloading.** What the player gathers goes into the shared stock at any connected island.
- **Collectors are bought,** one for each resource, as now. They don't come with the claim. The name stays:
  "Jetty" is home's second harbour level.
- **Warehouses.** The network has one limit for each resource, and a warehouse bought on any connected island
  raises it. Collectors stop when the stock of their resource is full.
- **Food.** Connected islands eat from the shared stock and don't need visits. They grumble when the food runs
  out, so a bigger empire needs more of it.
- **A broken link.** Only losing an island breaks one. Islands past the gap work from their own shelves, can go
  hungry, and ask for a new link.
- **The boat stays on its route for good.** It can't join the flotilla. This replaces the skiff that each first
  claim adds to the fleet now (PRD §9).
- **Captains.** The network replaces hauling between the player's own islands: supply runs, trade routes with
  chosen cargo, circuits, and deliveries for a workshop. Captains keep patrols, escorts, raids and selling
  voyages to open markets.

## Settled while drafting

Small gaps Claude filled. Evan can overrule any of them.

- Home is on the network from the start, so the first claim can only link to home.
- A link can be changed later, to any claimed island that still leaves a path to home.
- When a link breaks, the shared stock stays with the islands that still reach home. Islands past the gap start
  their own shelves empty, and what is on them joins the stock when they are linked again.
- If losing an island lowers a limit, goods over it are kept, and collectors wait until there is room.
- Provisions and fuel for the player's own ships come from the shared stock at any connected island.
- Selling voyages load from the shared stock.
- The Reasonable Sea's five industries (PRD §8) stay as they are, and their output joins the stock.
- An island that is lost and claimed again gets the same boat back.
- Until this is built, islands claimed outside the Reasonable Sea come without a boat and crew (D-145, which Evan
  accepted for now). When it is built, every island already claimed gets its boat and is asked for a link.
- Trade boats can't be attacked, in keeping with H1.
- Limits, prices and how much an island eats are start values, in `src/content`.

## Out of scope

- Colonies, taxes and capitals (H2, H3), and what a colony's rivals do to a network.
- Orders for flotillas, fleets and armadas (O7's later steps).
- New kinds of collector, warehouse or improvement.
- The sea widdershins of Arcadia.

## Done when

- Claiming an island asks for a link, suggests the nearest claimed island and shows the distance to each.
- With a chain of three islands, goods unloaded at the last one pay for an improvement at home and at the
  middle one, without sailing to either.
- A collector on any connected island fills the shared stock, stops at the limit, and starts again when a
  warehouse is bought on a different island.
- A connected island that is never visited stays content while there is food, and grumbles when there is none.
- In a game saved before this was built, every island already claimed outside the Reasonable Sea gets its boat and asks
  for a link, once.
- Losing the middle island cuts off the last one, which works from its own shelves until it is linked again.
- A trade boat makes a crossing between seas without damage, and can't be added to the flotilla.
- The old hauling orders are gone, and patrols, escorts, raids and selling voyages still work.
- The chart shows every link, and stays readable with a long chain.
- Everything above survives save and load.
- Evan has played it.
