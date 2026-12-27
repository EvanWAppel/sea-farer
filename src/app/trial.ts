import { BARS } from "../content/fleet-words";
import { REFUSED } from "../content/text";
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

/** A refusal in words that fit the order. */
export function whyNot(order: Command["type"], why: Refusal): string {
  const bars: Partial<Record<Command["type"], Partial<Record<Refusal, string>>>> = BARS;
  return bars[order]?.[why] ?? REFUSED[why];
}

/** The same, asked before the order is given. */
export function barWords(game: Game, command: Command): string | null {
  const why = barTo(game, command);
  return why && whyNot(command.type, why);
}
