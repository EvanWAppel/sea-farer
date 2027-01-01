import { start } from "../content/empire-words";
import { ACCOUNT } from "../content/hub-words";
import { isGone } from "../sim/dealings";
import { regionsHeld } from "../sim/hub";
import { countsAsSea } from "../sim/regions";
import { dayOf, type Game } from "../sim/state";
import { shortOf } from "./powers";
import { listed } from "./words";

/** One line of the account. */
export interface Entry {
  label: string;
  says: string;
}

/** What the campaign came to: the day it was settled, and everything else as it stands now. */
export function accountOf(game: Game): Entry[] {
  const { hub, world, holdings, captains, laidUp, losses, coin } = game;
  if (hub.settled === null) throw new Error("nothing has been settled");
  const L = ACCOUNT.labels;
  const powers = game.powers.map((p) => p.id).filter((id) => !isGone(game, id));
  const outer = world.regions.filter(countsAsSea).length;
  const seen = world.islands.filter((i) => i.seen).length;
  const names = captains.map((c) => c.name);
  return [
    { label: L.settled, says: ACCOUNT.day(dayOf({ tick: hub.settled })) },
    { label: L.regions, says: ACCOUNT.regions(regionsHeld(game), outer) },
    { label: L.islands, says: ACCOUNT.islands(holdings.length + 1) },
    { label: L.ships, says: ACCOUNT.ships(1 + captains.length + laidUp.length) },
    { label: L.captains, says: listed(names) || ACCOUNT.noCaptains },
    { label: L.powers, says: start(listed(powers.map(shortOf))) || ACCOUNT.nobody },
    { label: L.chart, says: ACCOUNT.chart(seen, world.islands.length) },
    { label: L.tries, says: ACCOUNT.tries(hub.tries) },
    { label: L.losses, says: ACCOUNT.losses(losses) },
    { label: L.coin, says: ACCOUNT.coin(coin) },
  ];
}
