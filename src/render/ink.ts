import { WASH } from "../content/drawing";
import type { PowerId } from "../content/powers";

/** The chart's colours, shared by everything drawn on it. */
export const INK = "#2b3a42";
export const PAPER = "#efe4c9";
export const LAND = WASH.paper;
export const RED = "#b5482f";
export const GLOW = "#1f9e96";
export const FOAM = "#f4fbf6";
export const SPACE = "#10181d";
/** What dusk, night and dawn are washed over the disc with. */
export const NIGHT = "#1a2c4a";
export const CLOTH = "#fffaf0";
export const RED_CLOTH = "#e9b9a6";
export const DECK = "#d9b98a";
export const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
/** Each power's own. None of them is red, which is the player's, or the light of the machine. */
export const POWER_INK: Record<PowerId, string> = {
  bureau: "#2f4f8f",
  salvage: "#94620c",
  unmoored: "#7b3a86",
  attendants: "#46702f",
};
