/** A path that remembers how it was drawn, so two charts can be compared without a browser. */
export class FakePath {
  ops: string[];
  constructor(path?: string) {
    this.ops = path ? [path] : [];
  }
}
for (const name of ["moveTo", "lineTo", "quadraticCurveTo", "closePath"])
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
      name === "createRadialGradient"
        ? (...at: number[]) => ({ addColorStop: (...c: unknown[]) => log.push(`stop ${at} ${c}`) })
        : (...args: unknown[]) => log.push(`${String(name)}(${args.map(show)})`),
    set: (_, name, value) => {
      if (typeof value !== "object") log.push(`${String(name)}=${value}`);
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}
