import { useEffect, useLayoutEffect, useReducer } from "preact/hooks";
import type { Settings } from "../app/settings";
import { PALETTES, setLook } from "../render/ink";
import { useSettings } from "./settings/useSettings";

const asked = () => window.matchMedia("(prefers-reduced-motion: reduce)");

/** Whether only what really moves is to move: by the setting, or if it leaves that to the computer, by that. */
export const isStill = (motion: Settings["motion"], system: boolean): boolean =>
  motion === "less" || (motion === "system" && system);

/** Puts what the player has chosen about how things look on the page itself, where the styles read it. */
export function useLooks(): void {
  const { text, motion, palette, strong } = useSettings();
  const [, refresh] = useReducer((n: number, _: undefined) => n + 1, 0);
  useEffect(() => {
    const system = asked();
    const tell = () => refresh(undefined);
    system.addEventListener("change", tell);
    return () => system.removeEventListener("change", tell);
  }, []);
  const still = isStill(motion, asked().matches);
  useLayoutEffect(() => {
    const { style, dataset } = document.documentElement;
    style.setProperty("--text", String(text / 100));
    dataset.palette = palette;
    dataset.motion = still ? "less" : "all";
    style.setProperty("--red", PALETTES[palette].red);
    style.setProperty("--glow", PALETTES[palette].words);
    dataset.patterns = strong ? "strong" : "usual";
    setLook({ palette, still, strong });
  }, [text, still, palette, strong]);
}
