import { BONUSES, type BonusId, BUILDINGS, type BuildingId, REGION, type Stage } from "./holdings";

/**
 * What the islands you hold have to say. Drafted by Claude for Evan's edit (T-408), in the crew's voice
 * (D-066): what is wrong and what fixes it stay plain, and the remark after them is the log's.
 */

type OuterRing = "inner" | "middle" | "rim";
/** Said after the useful part, one of them each time. Stranger toward the rim. */
type Asides = Record<OuterRing, readonly [string, string, string]>;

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
    wrong: "there are too few hands to guard it, and raiders have noticed",
    fix: "Leave more hands there, or build a fort",
  },
  resentful: {
    label: "Taken by force",
    wrong: "they remember how you got it",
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
      inner: [
        "Somebody's started a list. You're on it.",
        "They held a meeting about it. There's another planned, God help us.",
        "They'd like it known they're not upset. They are upset as hell.",
      ],
      middle: [
        "The complaints are numbered. The numbers don't start at one.",
        "Every chair on the island now faces the sea. Petty as fuck.",
        "They've written to you. They addressed it to the boat.",
      ],
      rim: [
        "The grumbling is coming from under the floor. The people have joined in to be polite.",
        "They're grumbling in shifts now, so it never lets up.",
        "The echo was the first to complain.",
      ],
    },
  },
  raids: {
    head: (island: string) => `${island} is weak enough to raid, and raiders can tell`,
    asides: {
      inner: [
        "There are boats offshore, counting your windows. Out loud.",
        "Some asshole's been asking what time the harbour shuts.",
        "Two strangers have been seen admiring the storehouse door.",
      ],
      middle: [
        "The lookout reports sails, and wants to quit being the lookout. Smart.",
        "Raiders have sent a card. It has a space for the date.",
        "The dogs are all barking at the same bit of horizon. Dogs know.",
      ],
      rim: [
        "Lights have been seen past the edge. They are getting on with something.",
        "The raiders have been practising. You can hear the goddamn applause.",
        "Tomorrow's tide has brought in footprints.",
      ],
    },
  },
  unrest: {
    head: (island: string) => `${island} is in open unrest and will soon be lost`,
    asides: {
      inner: [
        "They took the flag in for washing. Bullshit they did.",
        "They've elected somebody. It sure as shit wasn't you.",
        "Your portrait has been turned to the wall, for its own good.",
      ],
      middle: [
        "They quit saying your name. Now they spell it. Slowly.",
        "The bell is being rung from both ends.",
        "Everyone has gone indoors, including some who don't live there.",
      ],
      rim: [
        "The island's facing the other way now. Well, fuck you too.",
        "They've cut you out of the Wet Hymnal, oldest songs first. It took one evening.",
        "The shadows have already left.",
      ],
    },
  },
} as const satisfies Partial<Record<Stage, { head: (island: string) => string; asides: Asides }>>;

/** Reached from a worse stage. */
const BETTER = {
  calm: {
    head: (island: string) => `${island} is calm again.`,
    asides: {
      inner: [
        "The list got filed. In the stove.",
        "Somebody waved. All five fingers. They checked.",
        "The meeting's adjourned. Nobody could find a damn thing to be mad about.",
      ],
      middle: [
        "The chairs face inland again. Nobody's mentioning it.",
        "They've apologised. To the boat.",
        "The complaints have been let go. Some of them flew.",
      ],
      rim: [
        "The floor's gone quiet. It wants thanking. Nobody's thanking a floor.",
        "The echo has withdrawn its remarks.",
        "Everyone slept, and at the usual time, and only once.",
      ],
    },
  },
  grumbling: {
    head: (island: string) => `${island} is safer, but still grumbling. Keep looking after it.`,
    asides: {
      inner: [
        "The boats offshore have lost interest, or count.",
        "The strangers have gone. They left the door a good review.",
        "The list is in order of size now. Around here that's progress.",
      ],
      middle: [
        "The raiders wrote to cancel. Polite sons of bitches.",
        "The lookout's agreed to stay the lookout. Under protest.",
        "The dogs have been told, and have accepted it.",
      ],
      rim: [
        "The lights past the edge have gone in for the night.",
        "The footprints have walked back out.",
        "There was applause, then coats.",
      ],
    },
  },
  raids: {
    head: (island: string) =>
      `${island} is out of open unrest, but still weak enough to raid. Keep looking after it.`,
    asides: {
      inner: [
        "The flag's back up. It shrank in the wash.",
        "The person they elected has resigned, to spend more time with a goat.",
        "Your portrait faces the room again. It looks like it heard every damn word.",
      ],
      middle: [
        "Your name is back in use, in lower case.",
        "Only one end of the bell is being rung.",
        "People have come out of doors. The count is nearly right.",
      ],
      rim: [
        "The island has turned back around. Mind the corners.",
        "You're back in the songs. A bit part in The Bosun's Other Leg.",
        "Most of the shadows have come home.",
      ],
    },
  },
} as const satisfies Partial<Record<Stage, { head: (island: string) => string; asides: Asides }>>;

export interface StageNews {
  island: string;
  ring: OuterRing;
  stage: Stage;
  worse: boolean;
  /** The worst of what is wrong there now, if anything is. */
  trouble: keyof typeof TROUBLES | null;
  /** Any whole number. It chooses the aside. */
  turn: number;
}

/** An island has moved to another stage: which one, what is wrong and what fixes it, then the aside. */
export function stageNotice({ island, ring, stage, worse, trouble, turn }: StageNews): string {
  if (worse) {
    if (stage === "calm") throw new Error("calm is never worse");
    const { head, asides } = WORSE[stage];
    const { wrong, fix } = trouble ? TROUBLES[trouble] : SHAKEN;
    return `${head(island)}: ${wrong}. ${fix}. ${asides[ring][turn % 3]}`;
  }
  if (stage === "unrest") throw new Error("unrest is never better");
  const { head, asides } = BETTER[stage];
  return `${head(island)} ${asides[ring][turn % 3]}`;
}

const HUNGRY = {
  inner: "They're eyeing the seagulls. The seagulls are eyeing them right back.",
  middle: "Dinner's being described instead. Grim as hell.",
  rim: "They have laid the table anyway. Something has sat down.",
} as const satisfies Record<OuterRing, string>;

const REVOLT = {
  inner: "They asked for the keys back and thanked you for your interest. Thanked you.",
  middle: "The paperwork says you left them. Slick fuckers.",
  rim: "They say you were never there, and they've got the tide to back them up.",
} as const satisfies Record<OuterRing, string>;

/** Why an office has stopped, after "The office in Somewhere". */
const SHUT = {
  coin: "has shut: there was no coin to pay it.",
  region: "has shut: you no longer control the region.",
  unrest: "has shut: the island it stands on is in open unrest.",
  lost: "went with the island it stood on.",
} as const;

export const HOLDING_NOTICE = {
  hungry: (island: string, ring: OuterRing) =>
    `${island} is hungry: the provisions there have run out. Bring some. ${HUNGRY[ring]}`,
  revolt: (island: string, ring: OuterRing) =>
    `${island} has revolted, and is no longer yours. What was there is theirs. ${REVOLT[ring]}`,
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
    `The office in ${region} is open. The islands there feed each other, and have been introduced to your hat.`,
  officeShut: (region: string, why: keyof typeof SHUT) =>
    `The office in ${region} ${SHUT[why]} The islands there are back on their own stores, and will want visits again.`,
  /** Given how long there is coin for, in words. */
  officePay: (days: string) =>
    `There is coin to pay your offices for ${days}. After that they shut, and every island there wants food and visits again. ` +
    "The clerks have started saying good morning.",
} as const;
