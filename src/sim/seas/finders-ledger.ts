import { GOOD_IDS, GOODS, type Goods } from "../../content/goods";
import { lines as L, SEA, terms as T, W } from "../../content/seas/finders-words";
import type { SeaTools } from "../sea-tools";
import type { Game, GameEvent } from "../state";

export function local(g: Game, id: number) {
  const i = g.world.islands.find((i) => i.id === id);
  if (!i) throw Error("Missing island");
  return i;
}
export function island(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
export function memory(g: Game) {
  const m = g.seas[SEA];
  if (!m) throw Error(SEA);
  return m;
}
export const log = (text: string): GameEvent => ({ type: "claim-log", text });

export function sellBack(g: Game) {
  const f = memory(g).facts;
  const paid = Math.min(g.coin, T.credit);
  g.coin -= paid;
  f.credit = Number(f.credit ?? 0) + T.credit - paid;
  return [log(W.charge(T.credit, T.credit - paid))];
}
export function lost(g: Game) {
  memory(g).facts.phase = "ready";
  return [log(L.sold), ...sellBack(g)];
}

export const cargo = (hold: Goods) => GOOD_IDS.filter((k) => hold[k] > 0);
export function strip(g: Game, share = T.take) {
  const f = memory(g).facts;
  const items = cargo(g.ship.hold).map((k) => {
    const n = Math.ceil(g.ship.hold[k] * share);
    g.ship.hold[k] -= n;
    f[`owed:${k}`] = Number(f[`owed:${k}`] ?? 0) + n;
    return W.count(n, GOODS[k].name);
  });
  return items.length
    ? [log(L.board), log(L.signed), log(W.receiptFor(items.join(", "))), log(L.bill)]
    : [log(L.empty)];
}

export function unattended(g: Game, tools: SeaTools) {
  if (
    g.world.regions[g.region]?.name !== SEA ||
    g.captains.some((c) => !c.islander && c.order?.kind === "escort")
  )
    return [];
  const f = tools.remember(g, { sea: SEA }).facts;
  return f.phase === "label" ? [] : strip(g, 1);
}
