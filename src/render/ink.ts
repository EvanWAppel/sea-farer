import { WASH } from "../content/drawing";
import type { PowerId } from "../content/powers";
import type { Depth } from "../content/tuning";

/** The chart's colours, shared by everything drawn on it. */
export const INK = "#2b3a42";
/** For lines about the water itself, so that none is taken for a coast. */
export const SEA_INK = "#1d525e";
export const PAPER = "#efe4c9";
export const LAND = WASH.paper;
export const FOAM = "#f4fbf6";
export const SPACE = "#10181d";
/** What dusk, night and dawn are washed over the disc with. */
export const NIGHT = "#1a2c4a";
export const CLOTH = "#fffaf0";
export const RED_CLOTH = "#e9b9a6";
export const DECK = "#d9b98a";
export const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
/** The sea where it is shallow, from the middle to the rim. */
export const SEA = [
  [0, "#ece2c6"],
  [0.55, "#dcdfc8"],
  [0.86, "#b5cec4"],
  [1, "#74aeac"],
] as const;
/**
 * The same for each depth, and for shallows that the ship can't get to, which are nearer to what is
 * round them. The rim's own blue is as dark as any of them gets.
 */
export const WATER = {
  shallow: SEA,
  beyond: [
    [0, "#e2dec6"],
    [0.3, "#d7dcc7"],
    [0.55, "#cdd9c6"],
    [0.8, "#a9c9bf"],
    [1, "#74aeac"],
  ],
  deep: [
    [0, "#d6dac6"],
    [0.3, "#c9d7c7"],
    [0.68, "#b6cfc3"],
  ],
  ocean: [
    [0.5, "#a3cac0"],
    [0.8, "#91c0b8"],
    [1, "#74aeac"],
  ],
} as const satisfies Record<Depth | "beyond", readonly (readonly [at: number, colour: string])[]>;

interface Palette {
  /** The player's, and whatever is wrong. In words on the page as well. */
  red: string;
  /** The light of the machine, and whatever is right. */
  glow: string;
  /** The same in words on the page, which have to be darker to be read. */
  words: string;
  /** Each power's own. None of them is red, which is the player's, or the light of the machine. */
  powers: Record<PowerId, string>;
}

/** The usual colours, and ones that stay apart for eyes that see fewer. Nothing goes by colour alone in either. */
export const PALETTES = {
  usual: {
    red: "#ac3818",
    glow: "#137a74",
    words: "#116a65",
    powers: {
      bureau: "#243c6c",
      salvage: "#846054",
      unmoored: "#6c30a8",
      attendants: "#246c0c",
    },
  },
  clear: {
    red: "#a8380c",
    glow: "#0a6aa0",
    words: "#005f93",
    powers: {
      bureau: "#2a2a78",
      salvage: "#540000",
      unmoored: "#9c34e8",
      attendants: "#007884",
    },
  },
} as const satisfies Record<string, Palette>;
export type PaletteId = keyof typeof PALETTES;

/** These change with the palette, so nothing may keep a copy. */
export let RED: string = PALETTES.usual.red;
export let GLOW: string = PALETTES.usual.glow;
export const POWER_INK: Record<PowerId, string> = { ...PALETTES.usual.powers };

/** How the player wants things drawn. The same for everything on the screen, so it isn't handed about. */
export interface Look {
  palette: PaletteId;
  /** Whether only what really moves is to move, and nothing for show. */
  still: boolean;
  /** Whether borders have patterns that can't be overlooked. */
  strong: boolean;
  /** How large words and marks are, as a share of their usual size. */
  text: number;
}
export const USUAL_LOOK: Look = { palette: "usual", still: false, strong: false, text: 1 };
export const look: Look = { ...USUAL_LOOK };

export function setLook(some: Partial<Look>): void {
  Object.assign(look, some);
  const { red, glow, powers } = PALETTES[look.palette];
  RED = red;
  GLOW = glow;
  Object.assign(POWER_INK, powers);
}

/** The time for whatever moves only for show. With less motion, that stands still. */
export const forShow = (time: number): number => (look.still ? 0 : time);

/** The font for a label this many pixels tall at the usual size, as large as the player's text is. */
export const lettering = (
  size: number,
  style = "italic",
  family = SERIF,
  text = look.text,
): string => `${style} ${size * text}px ${family}`.trim();
