import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NONE_MOVED } from "../../src/app/keys";
import { change, followOthers, onChange, readSettings, settings } from "../../src/app/settings";

const USUAL = {
  lessons: true,
  sounds: 70,
  music: 50,
  muted: false,
  text: 100,
  motion: "system",
  palette: "usual",
  strong: false,
  keys: NONE_MOVED,
};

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
    '{"text":110}',
    '{"text":"200"}',
    '{"motion":"none"}',
    '{"palette":"toString"}',
    '{"strong":1}',
    '{"keys":{"sea":{"KeyE":"KeyR"},"fight":{}}}',
  ])("are as usual where %s makes no sense", (text) => expect(readSettings(text)).toEqual(USUAL));

  it("keep how things look, and the keys, with everything else", () => {
    const keys = { sea: { KeyE: "KeyR", KeyR: "KeyE" }, fight: {} };
    const chosen = { text: 150, motion: "less", palette: "clear", strong: true, keys };
    expect(readSettings(JSON.stringify(chosen))).toEqual({ ...USUAL, ...chosen });
  });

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

  it("keep up with other tabs, so that a change here undoes nothing there", () => {
    const page = new EventTarget();
    vi.stubGlobal("window", page);
    followOthers();
    const tell = vi.fn();
    const stop = onChange(tell);
    const elsewhere = (key: string | null, newValue: string | null) =>
      page.dispatchEvent(Object.assign(new Event("storage"), { key, newValue }));
    change({ text: 100 });
    const [key] = [...stored.keys()];
    if (!key) throw new Error("nothing was stored");
    elsewhere(key, JSON.stringify({ ...USUAL, muted: true }));
    expect(tell).toHaveBeenCalledTimes(2);
    change({ text: 150 });
    expect(settings()).toEqual({ ...USUAL, muted: true, text: 150 });
    expect(readSettings(stored.get(key) ?? null)).toEqual(settings());
    // Something else is no business of this.
    elsewhere("sea-farer:save", "{}");
    expect(settings().muted).toBe(true);
    // Everything cleared.
    elsewhere(null, null);
    expect(settings()).toEqual(USUAL);
    stop();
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
