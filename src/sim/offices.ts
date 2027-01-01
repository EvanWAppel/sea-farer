import { BUILDINGS, OFFICE } from "../content/holdings";
import { captainBill } from "./captains";
import { depotHere } from "./holdings";
import { wageOf } from "./people";
import { canAfford, pay } from "./port";
import { controls, regionOf } from "./regions";
import { wageRate } from "./seas/much-obliged-water";
import { isWorking, tithesOf } from "./stability";
import { type Game, type GameEvent, type Holding, type Refusal, refuse, ticksIn } from "./state";

/**
 * Offices. While one is open, the islands the player holds in its region feed each other and count as
 * visited. What that means for an island is in `stability.ts`.
 */

export type Shut = Extract<GameEvent, { type: "office-shut" }>["why"];

/** An office, finished or not. */
export interface Office {
  region: number;
  island: number;
  /** Null at home. */
  holding: Holding | null;
  /** The tick it is finished, or null if it is. */
  ready: number | null;
}

/** Every office there is, home's first and then in the order the islands were taken. */
export function officesOf(game: Game): Office[] {
  const { offices, home, holdings, tick } = game;
  const all: Office[] = [];
  if (offices.home !== null) {
    const ready = tick < offices.home ? offices.home : null;
    all.push({ region: regionOf(game, home), island: home, holding: null, ready });
  }
  for (const holding of holdings) {
    const { island, buildings, building } = holding;
    const coming = building?.id === "office" ? building.ready : null;
    if (coming === null && !buildings.includes("office")) continue;
    all.push({ region: regionOf(game, island), island, holding, ready: coming });
  }
  return all;
}

export const officeIn = (game: Game, region: number): Office | null =>
  officesOf(game).find((o) => o.region === region) ?? null;

/** Why an office that is finished couldn't be open, whatever there is to pay it with, or null. */
function reasonShut(office: Office | null, ours: boolean): Exclude<Shut, "coin"> | null {
  if (!office || office.ready !== null) return "lost";
  if (office.holding?.stage === "unrest") return "unrest";
  return ours ? null : "region";
}

/** Why the office in a region is shut, or null if it is open. */
export function whyShut(game: Game, region: number): Shut | null {
  const why = reasonShut(officeIn(game, region), controls(game, region));
  return why ?? (game.offices.open.includes(region) ? null : "coin");
}

/** Whether the player's islands in a region are being looked after. */
export const isTended = (game: Game, region: number): boolean =>
  game.offices.open.includes(region) && whyShut(game, region) === null;

/** Coin a day for every office that could be open. */
export const officeBill = (game: Game): number =>
  officesOf(game).filter((o) => reasonShut(o, controls(game, o.region)) === null).length *
  OFFICE.coin;

/** Coin a day for the offices that are open. One that is shut costs nothing. */
export const officePay = (game: Game): number =>
  game.offices.open.filter((region) => isTended(game, region)).length * OFFICE.coin;

/** Coin a day that the islands of each region would send an office there, by region. */
export function duesIn(game: Game): number[] {
  const dues = game.world.regions.map(() => 0);
  for (const holding of game.holdings) {
    if (!isWorking(holding)) continue;
    const region = regionOf(game, holding.island);
    dues[region] = (dues[region] as number) + OFFICE.dues;
  }
  return dues;
}

/** Coin a day that comes in from every office that is open. */
export function duesOf(game: Game): number {
  const dues = duesIn(game);
  const open = game.offices.open.filter((region) => isTended(game, region));
  return open.reduce((sum, region) => sum + (dues[region] as number), 0);
}

/** Coin a day in tribute that the player pays, less what is paid to them. */
const tributePaid = ({ powers }: Game): number =>
  powers.reduce((sum, { terms: { tribute } }) => {
    if (!tribute) return sum;
    return sum + (tribute.by === "you" ? tribute.coin : -tribute.coin);
  }, 0);

/**
 * Days until there is no coin for the offices, or Infinity if there always will be. It counts what
 * comes and goes by itself: tithes and dues, the offices, tribute, captains and crew.
 */
export function payLasts(game: Game): number {
  const { coin, captains, people } = game;
  const wages = captainBill(captains) + people.reduce((sum, p) => sum + wageOf(p), 0);
  const drain = officePay(game) + wages * wageRate(game) + tributePaid(game) - tithesOf(game);
  return drain > 0 ? coin / drain : Number.POSITIVE_INFINITY;
}

/** Whole coins that came due over the `days` that end now. Going by the clock leaves no change to keep. */
export function coinDue({ tick }: Pick<Game, "tick">, days: number, perDay: number): number {
  const paid = (at: number) => Math.floor((at * perDay) / ticksIn(1));
  return paid(tick) - paid(tick - ticksIn(days));
}

/** Pay the offices that are open, shut those that can't be, and open those that can. */
export function passOffices(game: Game, days: number, ours: readonly boolean[]): GameEvent[] {
  const { offices, home, tick } = game;
  const events: GameEvent[] = [];
  if (offices.home !== null && tick >= offices.home && tick - ticksIn(days) < offices.home)
    events.push({ type: "built", island: home, building: "office" });
  const all = officesOf(game);
  if (all.length === 0 && offices.open.length === 0) return events;

  const dues = duesIn(game);
  const shutIn = (region: number) =>
    reasonShut(all.find((o) => o.region === region) ?? null, ours[region] === true);
  offices.open = offices.open.filter((region) => {
    // Its pay comes out of what its islands send, and only the rest of it out of the player's box.
    const costs = OFFICE.coin - (dues[region] as number);
    const due = Math.sign(costs) * coinDue(game, days, Math.abs(costs));
    const why = shutIn(region) ?? (game.coin < due ? "coin" : null);
    if (why) events.push({ type: "office-shut", region, why });
    else game.coin -= due;
    return why === null;
  });
  for (const { region } of all) {
    if (offices.open.includes(region) || shutIn(region)) continue;
    if (game.coin < OFFICE.coin * (offices.open.length + 1)) continue;
    offices.open.push(region);
    events.push({ type: "office-open", region });
  }
  if (coinDue(game, days, 1) > 0 && officePay(game) > 0) {
    const left = payLasts(game);
    if (left < OFFICE.warns) events.push({ type: "office-pay", days: left });
  }
  return events;
}

/** What stands in the way of building one on an island of the player's, or null if nothing does. */
export function barToOffice(game: Game, island: number): Refusal | null {
  const region = regionOf(game, island);
  const there = officeIn(game, region);
  if (there) return there.island === island && there.ready === null ? "built" : "served";
  return controls(game, region) ? null : "not-ruled";
}

/** Home has no buildings but this one. */
export function buildAtHome(game: Game): GameEvent[] {
  if (depotHere(game)?.stores !== game.stores) return refuse("not-yours");
  const { needs, days } = BUILDINGS.office;
  const bar = barToOffice(game, game.home) ?? (canAfford(game, needs) ? null : "short");
  if (bar) return refuse(bar);
  pay(game, needs);
  game.offices.home = game.tick + ticksIn(days);
  return [];
}
