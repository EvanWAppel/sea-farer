import { describe, expect, it } from "vitest";
import {
  answerIndex,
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
  zoomKey,
} from "../../src/app/keys";
import { TOGETHER } from "../../src/content/company-words";
import { BATTLE } from "../../src/content/fight-words";
import { AT_WORKS } from "../../src/content/hub-words";
import { ACTIONS } from "../../src/content/settings-words";
import { KEYS } from "../../src/content/text";
import { STEPS } from "../../src/ui/battle/Orders";

it("counts answers from one on either row, only as far as the last answer", () => {
  expect(answerIndex("Digit1", 3)).toBe(0);
  expect(answerIndex("Numpad4", 4)).toBe(3);
  expect(answerIndex("Digit4", 3)).toBe(-1);
  expect(answerIndex("Digit5", 5)).toBe(4);
  expect(answerIndex("Digit0", 10)).toBe(9);
  expect(answerIndex("Numpad0", 10)).toBe(9);
  for (const code of ["Digit0", "KeyA", "Numpad0"]) expect(answerIndex(code, 4)).toBe(-1);
});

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

  it("zoom by where plus and minus are, or by what a key types where they are somewhere else", () => {
    expect(zoomKey({}, "Equal", "=")).toBe(1);
    expect(zoomKey({}, "Minus", "-")).toBe(-1);
    expect(zoomKey({}, "NumpadAdd", "+")).toBe(1);
    expect(zoomKey({}, "NumpadSubtract", "-")).toBe(-1);
    // A keyboard with plus on the key that is a bracket elsewhere.
    expect(zoomKey({}, "BracketRight", "+")).toBe(1);
    expect(zoomKey({}, "Slash", "_")).toBe(-1);
    expect(zoomKey({}, "KeyZ", "z")).toBe(0);
  });

  it("zoom from one key only once the zoom has been moved", () => {
    // Zoom in is on Z, and what Z did, which was nothing, is on the key that types a plus.
    const onZ = swap({}, "Equal", "KeyZ");
    expect(zoomKey(onZ, "KeyZ", "z")).toBe(1);
    expect(zoomKey(onZ, "Equal", "=")).toBe(0);
    expect(zoomKey(onZ, "Equal", "+")).toBe(0);
    // Nor from wherever else a plus is typed. Zoom out hasn't moved, and goes on as it did.
    expect(zoomKey(onZ, "BracketRight", "+")).toBe(0);
    expect(zoomKey(onZ, "Minus", "-")).toBe(-1);
    expect(zoomKey(onZ, "Slash", "-")).toBe(-1);
    // The number pad stays as it is, whatever it types and wherever the zoom has gone.
    expect(zoomKey(onZ, "NumpadAdd", "+")).toBe(1);
    expect(zoomKey(onZ, "NumpadAdd", "")).toBe(1);
    expect(zoomKey(swap({}, "Minus", "Digit4"), "NumpadSubtract", "")).toBe(-1);
    // Changed places with a key that has work to do: that work is all the old key does.
    const withL = swap({}, "Equal", "KeyL");
    expect(zoomKey(withL, "KeyL", "l")).toBe(1);
    expect(zoomKey(withL, "Equal", "=")).toBe(0);
    const with4 = swap({}, "Minus", "Digit4");
    expect(zoomKey(with4, "Digit4", "4")).toBe(-1);
    expect(zoomKey(with4, "Minus", "-")).toBe(0);
    // A key that has been moved for some other reason doesn't zoom by what it types either.
    expect(zoomKey(swap({}, "KeyE", "BracketRight"), "BracketRight", "+")).toBe(0);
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

  it("is said once: no key is in the menu's list for two things", () => {
    const names = listed(KEYS);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    // And what the list says of a key is what the settings say of it: by how each begins, for
    // every row that is one letter.
    const letters = KEYS.filter(([keys]) => /^[A-Z]$/.test(keys));
    expect(letters.length).toBeGreaterThan(12);
    for (const [key, says] of letters) {
      const start = says.toLowerCase().split(" ").slice(0, 2).join(" ");
      const action = ACTIONS.sea[`Key${key}` as keyof typeof ACTIONS.sea];
      expect(action.toLowerCase(), key).toContain(start);
    }
  });

  it("is on a key that can be moved, and has a name of its own", () => {
    for (const set of KEY_SETS) {
      const actions = Object.entries(ACTIONS[set]);
      for (const [code] of actions) expect(canMove(code)).toBe(true);
      expect(new Set(actions.map(([, does]) => does)).size).toBe(actions.length);
    }
  });
});
