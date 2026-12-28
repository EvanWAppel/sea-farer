import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { change, onChange, readSettings, settings } from "../../src/app/settings";

describe("settings", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => stored.set(k, v),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("are as usual until somebody changes them", () => {
    expect(readSettings(null)).toEqual({ lessons: true });
    expect(console.warn).not.toHaveBeenCalled();
  });

  it.each(["", "{", "[]", "3", '"x"', '{"lessons":"no"}', '{"lessons":null}', '{"other":1}'])(
    "are as usual where %s makes no sense",
    (text) => expect(readSettings(text)).toEqual({ lessons: true }),
  );

  it("keep a change, and tell whoever asked to be told", () => {
    const tell = vi.fn();
    const stop = onChange(tell);
    change({ lessons: false });
    expect(settings().lessons).toBe(false);
    expect(readSettings([...stored.values()][0] ?? null)).toEqual({ lessons: false });
    expect(tell).toHaveBeenCalledTimes(1);
    stop();
    change({ lessons: true });
    expect(tell).toHaveBeenCalledTimes(1);
  });

  it("still count when the browser won't store them", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    });
    change({ lessons: false });
    expect(settings().lessons).toBe(false);
    expect(console.warn).toHaveBeenCalled();
    change({ lessons: true });
  });
});
