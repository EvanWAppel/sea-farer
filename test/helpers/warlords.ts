import { strictEqual } from "node:assert";
import { claimCards } from "../../src/sim/claiming";
import { type Game, obey, step } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { anchorBy } from "./game";

export function visitIsland(g: Game, name: string) {
  const island = g.world.islands.find((i) => i.name === name);
  if (!island) throw Error(name);
  anchorBy(g, island);
  g.region = island.region;
  return island;
}

export function invite(g: Game, name: string) {
  const host = visitIsland(g, name);
  for (const i of g.world.islands)
    if (i.region === host.region && i !== host) takeIsland(g, i.id, "agreement");
}

export function respondAt(g: Game, name: string, choice = 0, host = name) {
  const island = visitIsland(g, name).id;
  if (host !== name) visitIsland(g, host);
  const card = claimCards(g).find((c) => c.island === island);
  if (!card) throw Error(name);
  const cmd = { type: "respond", island, step: card.step, choice } as const;
  const events = obey(g, cmd);
  if (g.claims.reply) events.push(...obey(g, cmd));
  strictEqual(
    events.some((e) => e.type === "refused"),
    false,
  );
}

export function pourOut(g: Game) {
  invite(g, "Last Call");
  respondAt(g, "Last Call");
  respondAt(g, "Last Call", 1);
  visitIsland(g, "Arcadia");
  step(g, []);
  strictEqual(g.seas["Mai Tai Town"]?.left, true);
}

export function winRide(g: Game, choice: 0 | 1) {
  invite(g, "Slurp");
  for (let n = 0; n < 5; n++) respondAt(g, "Slurp");
  respondAt(g, "Slurp", 1);
  respondAt(g, "Slurp", choice);
  strictEqual(g.seas["The Bleeding Edge"]?.facts.rail, choice === 0);
}
