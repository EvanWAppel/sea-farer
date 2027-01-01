import { BONUSES, type BonusId, BUILDINGS, type BuildingId, REGION, type Stage } from "./holdings";
import type { Band } from "./tuning";

/**
 * What the islands you hold have to say. Drafted by Claude for Evan's edit (T-408), in the crew's voice
 * (D-066): what is wrong and what fixes it stay plain, and the remark after them is the log's.
 */

/** Said after the useful part, one of them each time. Stranger in harder waters. */
type Asides = Record<Band, readonly [string, string, string]>;

interface Trouble {
  label: string;
  /** What is wrong, to follow a colon. */
  wrong: string;
  /** What fixes it, as an order. */
  fix: string;
}

/** What moves an island's stability for the worse. */
export const TROUBLES = {
  hungry: { label: "Hungry", wrong: "there is nothing to eat", fix: "Bring provisions" },
  forgotten: {
    label: "Not seen you lately",
    wrong: "nobody has seen you in days",
    fix: "Anchor there, where they can see you",
  },
  bare: {
    label: "Poorly guarded",
    wrong: "there are too few hands to guard it",
    fix: "Leave more hands there, or build a fort",
  },
  resentful: {
    label: "Taken by force",
    wrong: "you took it by force, and they remember",
    fix: "Keep it fed, guarded and visited until they stop bringing it up",
  },
  stretched: {
    label: "Too many islands",
    wrong: "you hold more islands than you can keep an eye on",
    fix: "Open an office in a region, or reach a higher level",
  },
} as const satisfies Record<string, Trouble>;

/** For an island set back by something that is already over, such as a raid. */
export const SHAKEN = {
  wrong: "it hasn't got over what happened",
  fix: "Keep it fed, guarded and visited",
} as const;

/** What moves it for the better. */
export const COMFORTS = {
  fed: { label: "Fed" },
  visited: { label: "Seen you lately" },
  guarded: { label: "Well guarded" },
  region: { label: "You control the region" },
  calm: { label: "Good manners" },
} as const;

/** Reached from a better stage. The notice names the island, then says what is wrong and what fixes it. */
const WORSE = {
  grumbling: {
    head: (island: string) => `${island} is grumbling`,
    asides: {
      easy: [
        "Somebody's started a list. You're on it.",
        "They held a meeting about it. There's another planned, God help us.",
        "They'd like it known they're not upset. They are upset as hell.",
      ],
      middling: [
        "They've numbered their complaints, and sent you number forty first. They're saving the others.",
        "They've turned every chair on the island so its back is to your flag. Petty as fuck.",
        "They've written to complain. They addressed it to the boat, because they like the boat.",
      ],
      hard: [
        "The grumbling is coming from under the floor. The people have joined in to be polite.",
        "They're grumbling in shifts now, so it never lets up.",
        "The echo started complaining before anybody else did.",
      ],
    },
  },
  raids: {
    head: (island: string) => `${island} is weak enough to raid, and raiders can tell`,
    asides: {
      easy: [
        "There are boats offshore, counting your windows. Out loud.",
        "Some asshole's been asking what time the harbour shuts.",
        "Two strangers stopped to admire the storehouse door. They asked how thick it was.",
      ],
      middling: [
        "The lookout reports sails, and wants to quit being the lookout. Smart.",
        "Raiders have sent a card to say they're coming. They've left the date blank.",
        "The dogs are all barking at the same bit of horizon. Dogs know.",
      ],
      hard: [
        "There are lights offshore at night. They seem to be taking measurements.",
        "The raiders have been practising. You can hear the goddamn applause.",
        "Footprints came in on the tide this morning. Nobody was standing in them.",
      ],
    },
  },
  unrest: {
    head: (island: string) => `${island} is in open unrest and will soon be lost`,
    asides: {
      easy: [
        "They say they've only taken your flag down to wash it. Bullshit they have.",
        "They've elected somebody. It sure as shit wasn't you.",
        "Your portrait has been turned to the wall, for its own good.",
      ],
      middling: [
        "Nobody says your name there any more. They spell it, so the children won't pick it up.",
        "Two crowds are fighting over who gets to ring the alarm bell. It's ringing either way.",
        "Everyone has gone indoors, including some who don't live there.",
      ],
      hard: [
        "The island's facing the other way now. Well, fuck you too.",
        "They went through the Wet Hymnal and cut out every line about you. It took one evening, and there was singing.",
        "Everybody's shadow has packed up and left already.",
      ],
    },
  },
} as const satisfies Partial<Record<Stage, { head: (island: string) => string; asides: Asides }>>;

/** Reached from a worse stage. */
const BETTER = {
  calm: {
    head: (island: string) => `${island} is calm again.`,
    asides: {
      easy: [
        "The list got filed. In the stove.",
        "Somebody waved. All five fingers. They checked.",
        "The meeting's adjourned. Nobody could find a damn thing to be mad about.",
      ],
      middling: [
        "They've turned all the chairs back round. Nobody's mentioning it.",
        "They've apologised. To the boat.",
        "They've burned your complaints, all but number seven. They won't say what number seven is.",
      ],
      hard: [
        "The floor's gone quiet. It wants thanking. Nobody's thanking a floor.",
        "The echo has withdrawn its remarks.",
        "Everyone slept, and at the usual time, and only once.",
      ],
    },
  },
  grumbling: {
    head: (island: string) => `${island} is safer, but still grumbling. Keep looking after it.`,
    asides: {
      easy: [
        "The boats offshore have given up counting your windows.",
        "The strangers have gone. They left the door a good review.",
        "There's still a list of complaints, but you're not at the top of it. Around here that's progress.",
      ],
      middling: [
        "The raiders wrote to cancel. Polite sons of bitches.",
        "The lookout's agreed to stay the lookout. Under protest.",
        "The dogs have stopped barking, except one, and he's just like that.",
      ],
      hard: [
        "The lights offshore have gone in for the night.",
        "The footprints have walked back into the sea.",
        "The raiders offshore took a bow and went home.",
      ],
    },
  },
  raids: {
    head: (island: string) =>
      `${island} is out of open unrest, but still weak enough to raid. Keep looking after it.`,
    asides: {
      easy: [
        "The flag's back up. It shrank in the wash.",
        "The person they elected has resigned, to spend more time with a goat.",
        "Your portrait faces the room again. It looks like it heard every damn word.",
      ],
      middling: [
        "They're saying your name again. Not nicely, but all the letters are there.",
        "They've stopped ringing the alarm bell. Somebody's arms gave out.",
        "People have come out of doors. The count is nearly right.",
      ],
      hard: [
        "The island has turned back around. Mind the corners.",
        "You're back in the songs. A bit part in The Bosun's Other Leg.",
        "Most of the shadows have come home, and they aren't saying where they've been.",
      ],
    },
  },
} as const satisfies Partial<Record<Stage, { head: (island: string) => string; asides: Asides }>>;

export interface StageNews {
  island: string;
  band: Band;
  local?: boolean;
  stage: Stage;
  worse: boolean;
  /** The worst of what is wrong there now, if anything is. */
  trouble: keyof typeof TROUBLES | null;
  /** Any whole number. It chooses the aside. */
  turn: number;
}

/** An island has moved to another stage: which one, what is wrong and what fixes it, then the aside. */
export function stageNotice({
  island,
  band,
  local,
  stage,
  worse,
  trouble,
  turn,
}: StageNews): string {
  if (worse) {
    if (stage === "calm") throw new Error("calm is never worse");
    const { wrong, fix } = trouble ? TROUBLES[trouble] : SHAKEN;
    if (local && stage === "raids")
      return `${island} is close to unrest: ${wrong}. ${fix}. ${WORSE.grumbling.asides.easy[turn % 3]}`;
    const { head, asides } = WORSE[stage];
    return `${head(island)}: ${wrong}. ${fix}. ${asides[band][turn % 3]}`;
  }
  if (stage === "unrest") throw new Error("unrest is never better");
  const { head, asides } = BETTER[stage];
  if (local && stage === "raids")
    return `${island} is out of open unrest. Keep looking after it. ${asides.easy[turn % 3]}`;
  return `${head(island)} ${asides[band][turn % 3]}`;
}

const HUNGRY = {
  easy: "They're eyeing the seagulls. The seagulls are eyeing them right back.",
  middling: "At dinner time somebody stands up and describes a dinner. Grim as hell.",
  hard: "They have laid the table anyway. Something has sat down.",
} as const satisfies Record<Band, string>;

const REVOLT = {
  easy: "They asked for the keys back and thanked you for your interest. Thanked you.",
  middling: "They've put it in writing that you left them. Slick fuckers.",
  hard: "They say you were never there, and they've got the tide to back them up.",
} as const satisfies Record<Band, string>;

/** Why an office has stopped, after "The office in Somewhere". */
const SHUT = {
  coin: "has shut: there was no coin to pay it.",
  region: "has shut: you no longer control the region.",
  unrest: "has shut: the island it stands on is in open unrest.",
  lost: "went with the island it stood on.",
} as const;

export const HOLDING_NOTICE = {
  hungry: (island: string, band: Band) =>
    `${island} is hungry: the provisions there have run out. Bring some. ${HUNGRY[band]}`,
  revolt: (island: string, band: Band) =>
    `${island} has revolted, and is no longer yours. What was there is theirs. ${REVOLT[band]}`,
  built: (island: string, building: BuildingId) =>
    `${BUILDINGS[building].name} finished on ${island}. Mostly level. Fuck it, it'll do.`,
  /** Given the name of the recipe. */
  made: (island: string, recipe: string) =>
    `The workshop on ${island} has finished: ${recipe.toLowerCase()}.`,
  regionWon: (region: string, bonus: BonusId) =>
    `You control ${region}. ${BONUSES[bonus].about} Nobody there remembers it being anyone else's.`,
  regionLost: (region: string, bonus: BonusId) =>
    `You no longer control ${region}, and have lost its gift: ${BONUSES[bonus].name.toLowerCase()}. ` +
    `Hold ${REGION.hold} islands there, none of them in open unrest, to have it back.`,
  officeOpen: (region: string) =>
    `The office in ${region} is open. The islands there feed each other, and a clerk goes round them in your hat, which counts as a visit.`,
  officeShut: (region: string, why: keyof typeof SHUT) =>
    `The office in ${region} ${SHUT[why]} The islands there are back on their own stores, and will want visits again.`,
  /** Given how long there is coin for, in words. */
  officePay: (days: string) =>
    `There is coin to pay your offices for ${days}. After that they shut, and every island there wants food and visits again. ` +
    "The clerks have started bringing you tea, and they look worried.",
} as const;
