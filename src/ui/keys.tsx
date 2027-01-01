import { createContext } from "preact";
import { useContext, useEffect, useReducer } from "preact/hooks";
import { type KeySet, type Layout, shortcuts, withKeys, written } from "../app/keys";
import { narration } from "./inherent-vice";
import { useSettings } from "./settings/useSettings";

/** Whether what is on the page is about the sea or a fight, as keys can mean something else in each. */
export const Keys = createContext<KeySet>("sea");

/** Only some browsers can tell what is printed on the keys. Until this has, they are as in the US. */
let layout: Layout | null = null;
const waiting = new Set<() => void>();

interface WithLayout {
  keyboard?: { getLayoutMap(): Promise<Layout> };
}
async function readLayout(): Promise<void> {
  const map = await (navigator as WithLayout).keyboard?.getLayoutMap();
  if (!map) return;
  layout = map;
  for (const tell of waiting) tell();
}
let asked = false;

/** What is printed on the keys, for a component that is to be drawn again once that is known. */
export function useLayout(): Layout | null {
  const [, refresh] = useReducer((n: number, _: undefined) => n + 1, 0);
  useEffect(() => {
    const tell = () => refresh(undefined);
    waiting.add(tell);
    if (!asked) {
      asked = true;
      void readLayout();
    }
    return () => {
      waiting.delete(tell);
    };
  }, []);
  return layout;
}

/** How to show keys here: wherever the player has put them, by what is printed on them. */
export function useKeys(which?: KeySet) {
  const here = useContext(Keys);
  const moved = useSettings().keys[which ?? here];
  const map = useLayout();
  return {
    /** Only keys, as in "W / S". */
    shown: (keys: string) => written(keys, moved, map),
    /** A sentence that names some, in brackets. */
    says: (text: string) => withKeys(text, moved, map),
    /** For `aria-keyshortcuts`. */
    aria: (keys: string) => shortcuts(keys, moved, map),
  };
}

/** Something that is said, by whoever says it, with any keys in it as they are now. */
export function Says({ text }: { text: string }) {
  return <>{narration(useKeys().says(text))}</>;
}

/** The key for something, after its name on a button. Named by where it is to begin with. */
export function Key({ of }: { of: string }) {
  const { shown } = useKeys();
  return (
    <kbd>
      <span class="bracket">(</span>
      {shown(of)}
      <span class="bracket">)</span>
    </kbd>
  );
}
