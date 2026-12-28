import { BONUSES, type BonusId, BUILDINGS, type BuildingId, REGION, type Stage } from "./holdings";

/** What the islands you hold have to say. Drafted by Claude for Evan's edit (T-408). */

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
        "Somebody has started a list.",
        "A meeting has been held about it, and another is planned.",
        "They would like it known that they are not upset.",
      ],
      middle: [
        "The complaints are numbered. The numbers don't start at one.",
        "All the chairs have been turned to face the sea.",
        "They have written to you. The letter was addressed to the boat.",
      ],
      rim: [
        "The grumbling is coming from under the floor. The people have joined in to be polite.",
        "They are grumbling in turns, so that it never stops.",
        "The echo was the first to complain.",
      ],
    },
  },
  raids: {
    head: (island: string) => `${island} is weak enough to raid, and raiders can tell`,
    asides: {
      inner: [
        "There are boats offshore, counting the windows.",
        "Somebody has asked what time the harbour shuts.",
        "Two strangers have been seen admiring the storehouse door.",
      ],
      middle: [
        "The lookout reports sails, and has asked to stop being the lookout.",
        "Raiders have sent a card. It has a space for the date.",
        "The dogs have started barking at one particular bit of horizon.",
      ],
      rim: [
        "Lights have been seen past the edge. They are getting on with something.",
        "The raiders have been practising. You can hear the applause.",
        "Tomorrow's tide has brought in footprints.",
      ],
    },
  },
  unrest: {
    head: (island: string) => `${island} is in open unrest and will soon be lost`,
    asides: {
      inner: [
        "The flag has been taken in for washing.",
        "They have elected somebody. It isn't you.",
        "Your portrait has been turned to the wall, for its own good.",
      ],
      middle: [
        "They have stopped using your name, and started spelling it.",
        "The bell is being rung from both ends.",
        "Everyone has gone indoors, including some who don't live there.",
      ],
      rim: [
        "The island has begun facing the other way.",
        "They have removed you from the oldest songs. It took one evening.",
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
        "The list has been filed.",
        "Somebody waved. It has been confirmed as a wave.",
        "The meeting has been adjourned, for lack of anything to be cross about.",
      ],
      middle: [
        "The chairs have been turned back around.",
        "They have apologised to the boat.",
        "The complaints have been let go. Some of them flew.",
      ],
      rim: [
        "The floor has gone quiet. It would like to be thanked.",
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
        "The list is now in order of size, which is progress.",
      ],
      middle: [
        "The raiders have written to cancel.",
        "The lookout has agreed to go on being the lookout.",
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
        "The flag is back up. It has shrunk.",
        "The person they elected has resigned, to spend more time with a goat.",
        "Your portrait faces the room again. It looks as though it heard everything.",
      ],
      middle: [
        "Your name is back in use, in lower case.",
        "Only one end of the bell is being rung.",
        "People have come out of doors. The count is nearly right.",
      ],
      rim: [
        "The island has turned back around. Mind the corners.",
        "You have been put back into the songs, in a minor part.",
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
  inner: "They have been looking at the seagulls, and the seagulls at them.",
  middle: "Dinner is being described instead.",
  rim: "They have laid the table anyway. Something has sat down.",
} as const satisfies Record<OuterRing, string>;

const REVOLT = {
  inner: "They have asked for the keys back, and thanked you for your interest.",
  middle: "The paperwork says that you left them.",
  rim: "They maintain that you were never there, and have the tide to back them up.",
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
    `${BUILDINGS[building].name} finished on ${island}. It is mostly level.`,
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
