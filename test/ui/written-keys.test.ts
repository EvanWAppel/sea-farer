import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A key that is written by hand is wrong as soon as the player moves it. On a page they go through
 * src/ui/keys.tsx, and in a sentence they are in round brackets, for `Says` to find.
 */
const ROOT = join(import.meta.dirname, "../..");
const files = (glob: string) => globSync(glob, { cwd: ROOT }).sort();
const NAME = "(?:[A-Z\\d+−]|Digit\\d|Key[A-Z])";

/** Every key in the file that is shown as it stands. */
function byHand(source: string): string[] {
  const text = source.replace(/\/\*[\s\S]*?\*\/|(?<![:"'`])\/\/.*$/gm, "");
  const shown = [
    // Text on the page: `(E)` or `press E` between tags, or in a string.
    ...text.matchAll(
      new RegExp(`(?<=[\\s>"'\`])\\(${NAME}(?: / ${NAME})*\\)(?=[\\s<"'\`.,])`, "g"),
    ),
    ...text.matchAll(new RegExp(`\\b[Pp]ress ${NAME}\\b`, "g")),
    ...text.matchAll(new RegExp(`<kbd[^>]*>\\s*${NAME}\\s*</kbd>`, "g")),
    ...text.matchAll(/<kbd[^>]*>\{(?!.*(?:shown|written|printedFor)).*\}<\/kbd>/g),
    ...text.matchAll(/aria-keyshortcuts="[^"]*"/g),
  ];
  return shown.map(([found]) => found.trim());
}

describe("keys on the page", () => {
  it.each(files("src/ui/**/*.tsx"))("are never written by hand in %s", (file) => {
    expect(byHand(readFileSync(join(ROOT, file), "utf8"))).toEqual([]);
  });

  it("would be found if they were", () => {
    expect(byHand("<b>Anchor (E)</b>")).toEqual(["(E)"]);
    expect(byHand('const s = "Sail (W / S)";')).toEqual(["(W / S)"]);
    expect(byHand("<p>press K for them</p>")).toEqual(["press K"]);
    expect(byHand("<kbd>E</kbd>")).toHaveLength(1);
    expect(byHand("<kbd>{hotkey}</kbd>")).toHaveLength(1);
    expect(byHand('<button aria-keyshortcuts="E" />')).toHaveLength(1);
    expect(byHand("<kbd>{shown(hotkey)}</kbd>")).toEqual([]);
    expect(byHand("<kbd>Esc</kbd> // press E")).toEqual([]);
  });

  it("are in brackets in every sentence, where they can be found", () => {
    const loose = files("src/content/*.ts").flatMap((file) => {
      const text = readFileSync(join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      return [...text.matchAll(/\b(?:[Pp]ress|[Kk]ey|[Hh]old) ([A-Z]|\d)\b/g)].map(
        ([found]) => `${file}: ${found}`,
      );
    });
    expect(loose).toEqual([]);
  });
});
