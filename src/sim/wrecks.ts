import { LOCAL } from "../content/reasonable";
import { SITES } from "../content/tuning";
import { roomFor } from "./cargo";
import { callHome } from "./fleets";
import { dist } from "./geometry";
import { type Boat, type Game, type GameEvent, refuse, ticksIn } from "./state";

/** Fresh wrecks have their own ids. Permanent sites never move when one goes. */
export function founder(game: Game, boat: Boat): void {
  const {
    id,
    fleet,
    name,
    ship: { x, y },
  } = boat;
  if (fleet !== undefined) callHome(game, (f) => f.id === fleet);
  game.boats = game.boats.filter((b) => b.id !== id);
  for (const other of game.boats) if (other.lead === id) delete other.lead;
  game.wrecks.push({
    x,
    y,
    id,
    name,
    until: game.tick + ticksIn(LOCAL.wreckDays),
    salvage: LOCAL.salvage,
  });
  if (game.wrecks.length > LOCAL.wreckLimit) game.wrecks.shift();
}

export const wreckHere = (game: Game) =>
  game.wrecks.find((w) => w.until > game.tick && dist(w, game.ship) <= SITES.reach);

export function salvage(game: Game, id: number): GameEvent[] {
  const wreck = wreckHere(game);
  if (!game.ship.anchored || !wreck || wreck.id !== id) return refuse("not-now");
  const n = Math.min(wreck.salvage, roomFor(game, "salvage"));
  if (!n) return refuse("hold-full");
  game.ship.hold.salvage += n;
  wreck.salvage -= n;
  if (!wreck.salvage) game.wrecks = game.wrecks.filter((w) => w !== wreck);
  return [];
}
