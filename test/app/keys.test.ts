import { describe, expect, it } from "vitest";
import {
  canMove,
  isFixed,
  isMoved,
  KEY_SETS,
  type Moved,
  NONE_MOVED,
  placeOf,
  printed,
  shortcuts,
  standsFor,
  swap,
  withKeys,
  written,
} from "../../src/app/keys";
import { TOGETHER } from "../../src/content/company-words";
import { BATTLE } from "../../src/content/fight-words";
import { AT_WORKS } from "../../src/content/hub-words";
import { ACTIONS } from "../../src/content/settings-words";
import { KEYS } from "../../src/content/text";
import { STEPS } from "../../src/ui/battle/Orders";

/** E and R have changed places, and then E's work and that of 1. */
const MOVED = swap(swap({}, "KeyE", "KeyR"), "KeyE", "Digit1");

describe("keys that have been moved", () => {
  it("change places, so that each still does one thing and nothing is left without", () => {
    const every = Object.keys(ACTIONS.sea);
    let moved: Moved = {};
    // A fair number of moves on top of each other, some back to where a key was before.
    const steps = ["KeyR", "KeyW", "Digit1", "KeyL", "Minus", "KeyE", "Slash"];
    steps.forEach((to, i) => {
      moved = swap(moved, every[(i * 5) % every.length] as string, to);
      const places = every.map((code) => placeOf(moved, code));
      expect(new Set(places).size).toBe(every.length);
      expect(places.map((at) => standsFor(moved, at))).toEqual(every);
      expect(isMoved({ sea: moved, fight: {} })).toBe(true);
    });
  });

  it("put what was on the new key where the old one was", () => {
    expect(placeOf(MOVED, "KeyE")).toBe("Digit1");
    expect(standsFor(MOVED, "Digit1")).toBe("KeyE");
    // What 1 did is where E's work had been until then.
    expect(placeOf(MOVED, "Digit1")).toBe("KeyR");
    expect(standsFor(MOVED, "KeyR")).toBe("Digit1");
    // R did nothing, and is on the key nobody wanted.
    expect(standsFor(MOVED, "KeyE")).toBe("KeyR");
    expect(standsFor(MOVED, "KeyW")).toBe("KeyW");
  });

  it("are as they were once they are moved back", () => {
    expect(swap(swap({}, "KeyE", "KeyR"), "KeyE", "KeyE")).toEqual({});
    expect(swap(swap({}, "KeyE", "KeyR"), "KeyR", "KeyR")).toEqual({});
    expect(swap({}, "KeyE", "KeyE")).toEqual({});
  });

  it("are never the ones that do the same everywhere", () => {
    for (const code of ["Escape", "Enter", "Space", "Tab", "ArrowUp"]) {
      expect(isFixed(code)).toBe(true);
      expect(canMove(code)).toBe(false);
      expect(() => swap({}, "KeyE", code)).toThrow(code);
    }
    expect(isFixed("KeyE")).toBe(false);
    expect(canMove("F5")).toBe(false);
  });

  it.each([
    null,
    3,
    {},
    { sea: {} },
    { sea: {}, fight: null },
    { sea: { KeyE: "KeyR" }, fight: {} },
    { sea: { KeyE: "KeyR", KeyW: "KeyR" }, fight: {} },
    { sea: { KeyE: "Escape", Escape: "KeyE" }, fight: {} },
    { sea: { KeyE: 4, KeyR: "KeyE" }, fight: {} },
  ])("aren't taken from what was stored if they make no sense: %j", (stored) => {
    expect(isMoved(stored)).toBe(false);
  });

  it("are taken from what was stored otherwise", () => {
    expect(isMoved(NONE_MOVED)).toBe(true);
    expect(isMoved(JSON.parse(JSON.stringify({ sea: MOVED, fight: {} })))).toBe(true);
  });
});

describe("the names of keys", () => {
  it("are shown where they are now, wherever they are written", () => {
    expect(written("E", MOVED)).toBe("1");
    expect(written("W / E", MOVED)).toBe("W / 1");
    expect(written("1 Esc", MOVED)).toBe("R Esc");
    expect(written("Space", MOVED)).toBe("Space");
    expect(withKeys("Weigh anchor (E), then sail (W / S).", MOVED)).toBe(
      "Weigh anchor (1), then sail (W / S).",
    );
  });

  it("leave everything else in a sentence alone", () => {
    const text = "Everyone (all 3 of them) Enters (or so) at E (EAST), 1 at a time ( E )";
    expect(withKeys(text, MOVED)).toBe(text);
  });

  it("are by what is printed on them, if the browser can tell", () => {
    const french = new Map([
      ["KeyQ", "a"],
      ["KeyA", "q"],
      ["Digit1", "&"],
      ["Equal", "="],
      ["Semicolon", "é"],
      ["KeyS", "ß"],
    ]);
    expect(printed("KeyQ")).toBe("Q");
    expect(printed("KeyQ", french)).toBe("A");
    expect(printed("Semicolon", french)).toBe("É");
    expect(printed("KeyS", french)).toBe("ß");
    // Digits need Shift there, and are digits all the same.
    expect(printed("Digit1", french)).toBe("1");
    expect(printed("Equal", french)).toBe("+");
    expect(written("Q / E", {}, french)).toBe("A / E");
  });

  it("have the names a screen reader expects", () => {
    expect(shortcuts("1 Esc", MOVED)).toBe("R Escape");
    expect(shortcuts("+ / −", {})).toBe("Plus -");
  });
});

describe("what can be moved", () => {
  const FIXED_NAMES = ["Space", "Esc", "Enter", "Arrows", "Left", "Right", "Up", "Down"];
  const listed = (rows: readonly (readonly [string, string])[]) =>
    rows.flatMap(([keys]) => keys.split(" ").filter((k) => k !== "/" && !FIXED_NAMES.includes(k)));
  const codesOf = (names: readonly string[]) =>
    names.map((n) => {
      const code = [...Object.keys(ACTIONS.sea), ...Object.keys(ACTIONS.fight)].find(
        (c) => printed(c) === n,
      );
      return code ?? `nothing is on ${n}`;
    });

  it("is everything the menu says has a key", () => {
    for (const code of codesOf(listed(KEYS))) expect(Object.keys(ACTIONS.sea)).toContain(code);
    const fight = [...listed(BATTLE.keys), ...listed(TOGETHER.keys), AT_WORKS.key[0]];
    for (const code of codesOf(fight)) expect(Object.keys(ACTIONS.fight)).toContain(code);
    for (const { code } of STEPS) expect(Object.keys(ACTIONS.fight)).toContain(code);
  });

  it("is on a key that can be moved, and has a name of its own", () => {
    for (const set of KEY_SETS) {
      const actions = Object.entries(ACTIONS[set]);
      for (const [code] of actions) expect(canMove(code)).toBe(true);
      expect(new Set(actions.map(([, does]) => does)).size).toBe(actions.length);
    }
  });
});
