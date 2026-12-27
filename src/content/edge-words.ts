/** What is said about the edge of the planet, and what is in it. Drafted by Claude for Evan's edit. */
import { BEASTS, type BeastKind, HAZARDS, type HazardKind, RELICS, type RelicKind } from "./rim";

export const EDGE_WORDS = {
  hazardSeen: (kind: HazardKind) => `${HAZARDS[kind].name}. ${HAZARDS[kind].about}`,
  hazard: {
    wave: "The wave breaks, slightly. You were under it.",
    light: "The light has been over your sails. There are holes with neat edges.",
    engine: "The tide engine has had hold of you.",
  } satisfies Record<HazardKind, string>,
  relicSeen: (kind: RelicKind) => `${RELICS[kind].name}. ${RELICS[kind].about}`,
  relicFed: (kind: RelicKind) => `${RELICS[kind].name} has been fed, and is going.`,
  relicStopped: (kind: RelicKind) => `${RELICS[kind].name} has stopped. It is hungry.`,
  beastSeen: (kind: BeastKind) => `${BEASTS[kind].name}. ${BEASTS[kind].about}`,
  beastGone: (kind: BeastKind) => `${BEASTS[kind].name} has gone.`,
  beastAte: (amount: number, good: string) => `It has had ${amount} ${good}. It was very discreet.`,
} as const;
