import { BLOCKADE } from "../content/breaking-in";
import { CAPTAIN_BARS } from "../content/captain-words";
import { CROSSINGS } from "../content/crossings";
import { DEEP } from "../content/deep";
import { EDGE_BARS } from "../content/edge-words";
import { BARS } from "../content/fleet-words";
import { HARBOUR_BARS } from "../content/harbour";
import { HUB_BARS } from "../content/hub-words";
import { PERK_BARS } from "../content/perks";
import { TEST_BARS } from "../content/test-games";
import { REFUSED, STOW_BARS } from "../content/text";
import { orderNeeds, whereabouts } from "../sim/convoy";
import { blessings } from "../sim/deep-passage";
import { crossingNeeded } from "../sim/deeps";
import { obey } from "../sim/game";
import type { Command, Game, Refusal } from "../sim/state";

/**
 * A copy of the game to try things out on. The land isn't copied, being most of the game: an order
 * that marks an island has no business being tried out.
 */
export function copyOf({ world, ...rest }: Game): Game {
  return { ...structuredClone(rest), world: { ...world, ports: structuredClone(world.ports) } };
}

/** Why the simulation would refuse an order now, or null if it wouldn't. Nothing is changed. */
export function barTo(game: Game, command: Command): Refusal | null {
  const refused = obey(copyOf(game), command).find((e) => e.type === "refused");
  return refused?.why ?? null;
}

/** An order that can be refused in words of its own. Taking a beaten ship is one, unlike sending it. */
type Ordered = Command["type"] | "commandeer";

const orderedBy = (command: Command): Ordered =>
  command.type === "spoils" && command.choose === "commandeer" ? "commandeer" : command.type;

/** A refusal in words that fit the order. */
export function whyNot(order: Ordered, why: Refusal): string {
  const bars: Partial<Record<Ordered, Partial<Record<Refusal, string>>>> = {
    ...BARS,
    ...CAPTAIN_BARS,
    ...HARBOUR_BARS,
    ...EDGE_BARS,
    ...HUB_BARS,
    ...STOW_BARS,
    ...PERK_BARS,
    ...TEST_BARS,
  };
  return bars[order]?.[why] ?? REFUSED[why];
}

export function whyRefused(command: Command, why: Refusal, game?: Game): string {
  if (
    why === "too-deep" &&
    game &&
    (command.type === "course" || command.type === "order-captain")
  ) {
    const captain = game.captains.find((c) => c.id === command.id);
    const n =
      command.type === "course"
        ? crossingNeeded(game.world, captain ? whereabouts(game, captain) : game.ship, command.to)
        : captain && command.order && orderNeeds(game, captain, command.order);
    if (n === "pilot") return DEEP.warning(blessings(game).length);
    if (n === "blockade") return BLOCKADE.need;
    if (n) return Number.isFinite(n) ? CROSSINGS.needs(n) : CROSSINGS.ocean;
  }
  return whyNot(orderedBy(command), why);
}

/** The same, asked before the order is given. */
export function barWords(game: Game, command: Command): string | null {
  const why = barTo(game, command);
  return why && whyRefused(command, why, game);
}
