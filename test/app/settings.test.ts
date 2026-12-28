import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { change, onChange, readSettings, settings } from "../../src/app/settings";

const USUAL = { lessons: true, sounds: 70, music: 50, muted: false };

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
    expect(readSettings(null)).toEqual(USUAL);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it.each([
    "",
    "{",
    "[]",
    "3",
    '"x"',
    '{"lessons":"no"}',
    '{"lessons":null}',
    '{"other":1}',
    '{"sounds":101}',
    '{"music":-1}',
    '{"music":"loud"}',
  ])("are as usual where %s makes no sense", (text) => expect(readSettings(text)).toEqual(USUAL));

  it("keep a change, and tell whoever asked to be told", () => {
    const tell = vi.fn();
    const stop = onChange(tell);
    change({ lessons: false });
    expect(settings().lessons).toBe(false);
    expect(readSettings([...stored.values()][0] ?? null)).toEqual({ ...USUAL, lessons: false });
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
