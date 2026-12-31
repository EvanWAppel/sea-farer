/** A path that remembers how it was drawn, so two charts can be compared without a browser. */
export class FakePath {
  ops: string[];
  constructor(path?: string) {
    this.ops = path ? [path] : [];
  }
}
for (const name of ["moveTo", "lineTo", "quadraticCurveTo", "arc", "closePath"])
  Object.assign(FakePath.prototype, {
    [name](this: FakePath, ...args: number[]) {
      this.ops.push(`${name}(${args})`);
    },
  });

const show = (v: unknown) => (v instanceof FakePath ? v.ops.join(";") : String(v));

/** A canvas that writes down everything done to it, in order. */
export function fakeCanvas(): { ctx: CanvasRenderingContext2D; log: string[] } {
  const log: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_, name) =>
      name === "createRadialGradient" || name === "createLinearGradient"
        ? (...at: number[]) => ({ addColorStop: (...c: unknown[]) => log.push(`stop ${at} ${c}`) })
        : (...args: unknown[]) => log.push(`${String(name)}(${args.map(show)})`),
    set: (_, name, value) => {
      if (typeof value !== "object") log.push(`${String(name)}=${value}`);
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}

/** How many flags and seals were drawn in this colour. They are the only boxes and rounds filled in it. */
export function marksIn(log: readonly string[], colour: string): number {
  let [fill, drawn, count] = ["", 0, 0];
  for (const line of log) {
    if (line.startsWith("fillStyle=")) fill = line.slice("fillStyle=".length);
    if (line === "beginPath()") drawn = 0;
    if (line.startsWith("arc(")) drawn++;
    if (line.startsWith("fillRect(") && fill === colour) count++;
    if (line === "fill()" && fill === colour) count += drawn;
  }
  return count;
}
