import type { Row } from "./workshop";

type Span = { top: number; bottom: number };
type Area = Span & { left: number; right: number };
export type Drop = number | "off" | null;

/** The destination is a job index, not its visible position. Finished work can leave gaps.
 * Pass the middle of another slip to cross it, whatever its height. */
export function queueDrop(
  row: Pick<Row, "which" | "state" | "spare">,
  { x, y }: { x: number; y: number },
  box: Area,
  waiting: readonly (Span & { which: number })[],
): Drop {
  const { which, state, spare } = row;
  if (!spare && (state !== "waiting" || !waiting.some((w) => w.which === which))) return null;
  if (x < box.left || x > box.right || y < box.top || y > box.bottom) return "off";
  if (spare) return null;
  let to = which;
  for (const other of waiting) {
    const middle = (other.top + other.bottom) / 2;
    if (other.which < which && y <= middle) return other.which;
    if (other.which > which && y >= middle) to = other.which;
  }
  return to === which ? null : to;
}
