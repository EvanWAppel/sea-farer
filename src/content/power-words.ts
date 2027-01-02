import { days, short, start } from "./empire-words";
import { OPINION, POWERS, type PowerId, TREATY, VIEW } from "./powers";

/**
 * The powers' screen, their envoys, and news of them. Drafted by Claude for Evan's edit (T-608).
 * The log and the Unmoored talk like the crew (D-066). The Bureau, the Company and the Attendants don't.
 */

/** Who hears of what. *Start values.* */
export const HEARD = {
  /** News of the powers gets about this far from the ship, and from any island of the player's. */
  news: 9600,
  /** A fleet can be made out from this far off either. */
  fleets: 2000,
  /** As many things as the page of what has happened goes back, */
  page: 60,
  /** and as many as fit in a notice. */
  notice: 2,
} as const;

/** What the player can give, in coin. */
export const GIFTS = [25, 100, 250] as const;

const signed = (n: number) => {
  const whole = Math.round(n);
  return `${whole > 0 ? "+" : whole < 0 ? "−" : ""}${Math.abs(whole)}`;
};
const points = (n: number) => (Math.abs(n) === 1 ? "1 point" : `${Math.abs(n)} points`);
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "The Bureau holds", but "the Unmoored hold". */
const PLURAL = new Set<string>([POWERS.unmoored.short, POWERS.attendants.short]);
export const verb = (them: string, one: string, many: string) => (PLURAL.has(them) ? many : one);
const is = (them: string) => verb(them, "is", "are");
export const has = (them: string) => verb(them, "has", "have");
const holds = (them: string) => verb(them, "holds", "hold");
const lands = (them: string) => verb(them, "lands", "land");
/** "The Bureau's", but "the Unmoored's" and "the Attendants'". */
const whose = (them: string) => `${them}${them.endsWith("s") ? "'" : "'s"}`;

const coins = (n: number) => `${n} coin`;

export const POWER_WORDS = {
  open: "Powers",
  title: "The other powers",
  about:
    "The four other powers on the disc write to each other about you. This is what we got by holding the envelopes up to a lamp.",
  close: "Back to sea",
  pages: { powers: "Who they are", news: "What has happened" },
  coin: (n: number) => `You have ${coins(n)}.`,
  /** In the list, when somebody of theirs is waiting, */
  waiting: "An envoy is waiting for you",
  /** and on the button that opens all this, once that has been put aside. */
  envoy: "Powers: envoy waiting",
  gone: "Nothing left of them",
  goneAbout: "They've lost every island they had. Somebody's using up the stationery.",
  strength: "Strength",
  holds: "Hold",
  holding: (islands: number, regions: number) =>
    `${count(islands, "island")}, and control ${regions === 0 ? "no region" : count(regions, "region")}`,
  yours: (islands: number, regions: number) =>
    `You hold ${count(islands, "island")} with home, and control ${regions === 0 ? "no region" : count(regions, "region")}.`,
  /** How mighty they are next to the player, by the least share that earns the words. */
  might: [
    [2.5, "Far mightier than you"],
    [1.3, "Mightier than you"],
    [0.75, "About as mighty as you"],
    [0.4, "Weaker than you"],
    [0, "Mostly letterhead"],
  ],
  wars: "At war with",
  noWars: "Nobody at the moment",
  you: "you",
  paper: "Between you",
  view: "Think of you",
  outOf: (n: number) =>
    `${signed(n)}, on a scale from ${signed(-VIEW.most)} to ${signed(VIEW.most)}`,
  /** By the least opinion that earns the words. */
  views: [
    [60, "Fond of you, and embarrassed about it"],
    [40, "Think well of you"],
    [15, "Friendly"],
    [-15, "Have no opinion of you that they would sign"],
    [-40, "Cool"],
    [-70, "Hostile"],
    [-VIEW.most, "Wish you had never been born"],
  ],
  why: "Why",
  signed,
  crowd: (regions: number, perDay: number) =>
    `You control ${count(regions, "region")}. All four powers say that is too many, and think ${perDay.toFixed(1)} points less of you for it each day.`,
  /** How things stand on paper, in the list and in full. */
  terms: {
    unaware: "Unaware",
    neutral: "Neutral",
    peace: "Peace",
    truce: "Truce",
    pact: "Pact",
    war: "At war with you",
  },
  termsAbout: {
    unaware: () =>
      "They’ve never heard of you. Call at one of their islands, hail a ship under their flag or write to them.",
    neutral: () => "They know who you are. Nobody has signed anything.",
    peace: () => "You’ve signed a peace treaty. Each side thinks it got the better copy.",
    truce: (left: number) =>
      `A truce for another ${days(left)}, and peace after that, if nobody spoils it.`,
    pact: () =>
      "A pact. Neither side attacks the other, and their islands are on your chart. It lasts until they sour on you.",
    war: () =>
      "War. Their ports are shut to you, and they can attack your islands. They've been meaning to get out more.",
  },
  tribute: {
    you: (coin: number, left: number) =>
      `You pay them ${coins(coin)} a day for another ${days(left)}, and they leave your islands alone.`,
    them: (coin: number, left: number) =>
      `They pay you ${coins(coin)} a day for another ${days(left)}, and leave your islands alone.`,
  },
} as const;

/** What the player can do about it, and what each comes to. */
export const DEALING = {
  title: "What you can do",
  gifts: "Give them something",
  give: (coin: number) => `Give ${coins(coin)}`,
  worth: (n: number) =>
    n < 0.5 ? "Hardly worth the envelope" : `Worth ${points(Math.round(n))} with them`,
  poor: (n: number) => `You are ${coins(n)} short`,
  /** Only said while somebody of theirs has an enemy. */
  enemies: (names: string) => `${start(names)} won't like it: you are being kind to their enemy.`,
  introduce: "Make contact",
  introduction: "Send a letter of introduction. That’ll put you on neutral terms.",
  letters: "Write to them",
  names: {
    peace: "Offer a peace treaty",
    truce: "Ask for a truce",
    pact: "Offer a pact",
    pay: "Pay them to leave you alone",
    "be-paid": "Have them pay you",
  },
  /** What it means if they agree. They would, when this is all that is said. */
  terms: {
    peace: () => "They would sign. A pact is safer if you’re worried about raids.",
    truce: () => `They would agree. No attacks for ${days(TREATY.truce)}, then peace.`,
    pact: () =>
      "They would agree. Neither side attacks the other for as long as they like you, and their islands go on your chart.",
    pay: (coin: number, war: boolean) =>
      `They would agree, for ${coins(coin)} a day over ${days(TREATY.tribute)}, the first of it now.` +
      (war ? " It ends the war." : ""),
    "be-paid": (coin: number) =>
      `They would agree, to ${coins(coin)} a day for ${days(TREATY.tribute)}. ` +
      `They would think ${points(OPINION.squeezed)} less of you.`,
  },
  /** What it means if they won't, before their reason. */
  no: (reason: string) => `They would refuse. ${reason}`,
  /** When it is something else that is agreed, and there is no asking for this as well. */
  arranged: "You have another agreement with them, and it rules this one out.",
  war: "Declare war",
  /** Said when asking again. */
  warAbout: (them: string, ports: number, less: number, breaks: Broken | null, tribute: boolean) =>
    `War with ${them}. ${
      ports > 0
        ? `${start(count(ports, "port"))} of theirs that you know of will be shut to you, and`
        : "Their ports will be shut to you, and"
    } they can attack your islands. They will think ${points(less)} less of you. ${breach(breaks, tribute)}`,
  warKeep: "Leave it",
  warSure: "Declare it",
  warAlready: "You are at war with them already.",
} as const;

/** What the player can go back on. Tribute only counts if it is the player who pays. */
export type Broken = "truce" | "pact" | "tribute";
const BROKEN: Record<Broken, string> = {
  truce: "your truce",
  pact: "your pact",
  tribute: "your promise to pay them",
};

/** What going back on an agreement costs, if there is one. */
export function breach(breaks: Broken | null, tribute: boolean): string {
  const said = breaks
    ? `It breaks ${BROKEN[breaks]}: all four of them will call you a cheat, and think ${points(OPINION.breach)} less of you.`
    : "The others will only watch.";
  return tribute ? `${said} The tribute stops.` : said;
}

/** What has changed their mind, to go in a list with how much it did. */
export const DEEDS = {
  gift: "What you gave them",
  trade: "Trade at their ports",
  boats: "What you did to a boat of theirs",
  islands: "What you did to an island of theirs",
  meddled: "What you did to a port in their waters",
  breach: "An agreement you broke",
  declared: "War, which you declared",
  squeezed: "Being made to pay you",
  chosen: "Something you were seen to do",
  refused: "Turning down their envoy",
  ignored: "Leaving their envoy without an answer",
  unpaid: "Tribute you didn't pay",
  friends: "Your kindness to their enemies",
  foes: "Your trouble with their enemies",
} as const;
export type DeedId = keyof typeof DEEDS;

export const BEGAN = "What they think of any stranger";
export const BEFORE = "Everything else, and time";

/** Said on the chart, on cards, and in notices. */
export const OWNED = {
  /** On an island's card. */
  island: (them: string) => `${start(them)} ${holds(them)} this.`,
  port: (them: string) =>
    `${start(them)} ${holds(them)} this. It has a harbour, a market, and a harbourmaster with opinions about your boat.`,
  /** A port that does nothing for the player. */
  shut: (them: string) =>
    `${start(them)} ${holds(them)} this, and you are at war. The harbour is shut to you until that is settled.`,
  /** The same in a few words, where there is only room for those. */
  brief: (them: string, shut: boolean) => (shut ? `${start(them)}. Shut: war` : start(them)),
  /** When asked to go ashore there. */
  refused: (them: string) =>
    `You are at war with ${them}, and this is their port, so it is shut to you. A man on the jetty is pointing at the sign.`,
  claim: "You could take it, which means war.",
  claimAtWar: "You could take it.",
  anchor: "Anchor beside it if you have business.",
} as const;

/** On a boat that sails for one of them, before anybody lays a hand on it. */
export const FLAG = {
  sails: (them: string) => `It sails for ${them}.`,
  war: (them: string) => `It sails for ${them}, and you are at war.`,
  /** One of a fleet on its way to the player's. */
  coming: (them: string) => `It sails for ${them}. It is on its way to take an island of yours.`,
  cost: (them: string, n: number) => `${start(them)} will think ${points(n)} less of you`,
  /** The same, of what only counts if it works. */
  costIf: (them: string, n: number) => `If they do, ${them} will think ${points(n)} less of you`,
  /** When it costs nothing with them. */
  free: (them: string) => `${start(them)} can hardly complain`,
} as const;

/** What claiming an island by force costs, besides the fight. */
export const FORCE = {
  war: (them: string) => `It is ${whose(them)}, so it means war`,
  atWar: (them: string) => `It is ${whose(them)}, and you are at war already`,
  breaks: (n: number, what: Broken) =>
    `It breaks ${BROKEN[what]}, and all four of them will think ${n} points less of you`,
  offends: (n: number) =>
    `They will think ${n} points less of you for trying, and more if it works`,
  meddles: (names: string, n: number) =>
    `${start(names)} control${names.includes(" and ") || PLURAL.has(names) ? "" : "s"} the region, and will think ${n} points less of you`,
  keep: "Leave it alone",
  sure: "Attack it anyway",
} as const;

/** Raids that are a power's, which come to stay. */
export const ATTACK = {
  label: (them: string, n: number, percent: number) =>
    `${start(them)} in ${days(n)}, ${percent}% it holds`,
  title: (them: string) => `Attack by ${them}`,
  says: (them: string, n: number, odds: string) =>
    `${start(them)} ${lands(them)} in ${days(n)}, to stay. ${odds}`,
  coming: (them: string, island: string, n: number) =>
    `${start(them)} ${is(them)} coming to take ${island}, and ${lands(them)} in ${days(n)}.`,
  odds: (strength: number, defence: number, percent: number) =>
    `They are ${short(strength)} strong and it can put up ${short(defence)}: ${percent}% that it holds without you.`,
  several: (names: string) => `Fleets are coming to take islands of yours: ${names}.`,
  one: (island: string, them: string, n: number, strength: number, percent: number) =>
    `${island} (${them}, ${days(n)}, ${short(strength)} strong, ${percent}% it holds)`,
  lost: (island: string, them: string) =>
    `${start(them)} ${has(them)} taken ${island}, and everything on it. They've asked you to have your post sent somewhere else.`,
  lostMany: (names: string, them: string) =>
    `${start(them)} ${has(them)} taken ${names}, and everything on them.`,
  close: (them: string, n: number) => `${start(them)} in ${days(n)}`,
  onChart: (island: string, them: string, n: number) => `${island}: ${them}, ${days(n)}`,
  oddsOnChart: (strength: number, percent: number) =>
    `${short(strength)} strong, ${percent}% it holds`,
  /** Said as the fight begins, by who sent the ship. */
  meets: (them: string) =>
    `${start(them)} ${has(them)} sent this ship to take the island. It has to get past you first.`,
  guards: (them: string) => `${start(them)} ${has(them)} sent out whoever was guarding the place.`,
  /** A patrol in a war, which doesn't stop to talk. */
  patrol: (them: string) =>
    `This is one of ${whose(them)} patrols. You are at war, so nobody's going to waste time on hello.`,
} as const;

/** News of the powers' own doings. */
export const RUMOURS = {
  taken: (by: string, island: string, from: string | null) =>
    from
      ? `${start(by)} ${has(by)} taken ${island} from ${from}.`
      : `${start(by)} ${has(by)} taken ${island}.`,
  fell: (them: string) =>
    `${start(them)} ${has(them)} lost their last island, and ${is(them)} no longer a power. There was a short speech.`,
  war: (a: string, b: string) => `${start(a)} and ${b} are at war.`,
  peace: (a: string, b: string) =>
    `${start(a)} and ${b} have made peace. Both say they won. Both are full of shit.`,
  /** What people are saying in a port, and what it does to the price of something. */
  port: (island: string, about: string, good: string, dear: boolean) =>
    `Word from ${island}: ${about} It has made ${good} ${dear ? "dear" : "cheap"}.`,
  more: (n: number) =>
    `${n} more ${n === 1 ? "thing has" : "things have"} happened: see Powers (O).`,
  /** The page of all of it. */
  none: "No news has reached you since you started this sitting, and the old news isn't saved. News keeps like fish, says Mother Pell.",
  about: "Everything you've been told, newest first. It isn't saved when you leave the game.",
  day: (n: number) => `Day ${n}`,
} as const;

/** What has changed between the player and a power without the player asking. */
export const NOTIFIED = {
  war: (them: string) =>
    `${start(them)} ${has(them)} declared war on you. Their ports are shut to you, and they can attack your islands. Well, shit.`,
  warYours: (them: string) => `You are at war with ${them}. Their ports are shut to you.`,
  truceOver: (them: string) =>
    `The truce with ${them} has run out. It is peace now, which has less paperwork.`,
  /** Several at once, as after everybody has been asked. */
  trucesOver: (them: string) =>
    `The truces with ${them} have run out. It is peace now, for as long as anybody can stand it.`,
  pactOver: (them: string) =>
    `${start(them)} ${has(them)} soured on you, and ended the pact. They were very polite about it. Assholes usually are.`,
  tributeDone: {
    /** With a truce or a pact as well, they still can't attack. */
    you: (them: string, open: boolean) =>
      `You have paid ${them} all you agreed to.${open ? " They can attack you again." : ""}`,
    them: (them: string) => `${start(them)} ${has(them)} paid all that was agreed, and stopped.`,
  },
  tributeBroken: {
    you: (them: string) =>
      `You couldn't pay ${them}, so the arrangement is off. They think ${OPINION.unpaid} points less of you.`,
    them: (them: string) => `${start(them)} ${has(them)} stopped paying you.`,
  },
  envoy: (them: string) => `An envoy from ${them} is alongside.`,
  /** Only somebody who wanted money holds it against the player. */
  envoyGone: (them: string, minds: boolean) =>
    `The envoy from ${them} has gone home without an answer${minds ? ", and they'll hold that against you" : ". It won't be held against you"}.`,
} as const;

/** An envoy, wherever one is waiting. */
export const ENVOY = {
  title: (them: string) => `An envoy from ${them}`,
  waits: (n: number) => `Waits another ${days(n)}`,
  yes: "Agree",
  no: "Refuse",
  later: "Put it aside",
  poor: (n: number) => `You have only ${n} coin.`,
  means: {
    tribute: {
      yes: (coin: number) =>
        `${coins(coin)} a day for ${days(TREATY.tribute)}, starting now, and they leave your islands alone.`,
      no: () =>
        `They will think ${OPINION.refused} points less of you, or ${OPINION.ignored} if you say nothing.`,
    },
    truce: {
      yes: () => `No attacks for ${days(TREATY.truce)}, then peace. Their ports open.`,
      no: () => "The war goes on. They won't think any less of you than they do already.",
    },
    pact: {
      yes: () => "Neither attacks the other, and their islands go on your chart.",
      no: () => "Things stay as they are, and nobody minds.",
    },
  },
  refused: (them: string) => `You have turned down ${them}.`,
  nobody: "Nobody is waiting for an answer. Enjoy it.",
  /** Asked for an answer while the envoy is out of sight. */
  hidden: (them: string) =>
    `The envoy from ${them} is still waiting. You can answer under Powers (O).`,
} as const;

/** How each of them puts things. */
interface Voice {
  /** What an envoy says. */
  asks: { tribute: string; truce: string; pact: string };
  /** What comes back to a gift, to something agreed, and to something that isn't. */
  thanks: string;
  agrees: string;
  refuses: string;
  /** Sent with a declaration of war. */
  declares: string;
}

export const VOICES = {
  bureau: {
    asks: {
      tribute:
        "We measure the sea, and your islands have been found in it. Measuring round them takes us an additional afternoon every day, for which there is a daily fee. Once it is paid, we shall have no reason to remove them.",
      truce:
        "Our war with you was entered in the diary as nine days, and it has run over. The man who lent us the boats has asked for them back. We propose to stop. Nobody need have won. Please initial here, and here, where it says “weather”.",
      pact: "You have been measured, and have come out level. This is uncommon, so we sent for a second man, and he got the same. We propose a pact, under which neither of us attacks the other. There would be a plaque, of modest size.",
    },
    thanks: "Received, counted, and entered under Sundries.",
    agrees: "Approved. Keep the pink copy.",
    refuses: "Refused. There was no box on the form for what you want, and we are not drawing one.",
    declares:
      "We are at war with you. The form is enclosed. You needn't fill in anything. We have taken the liberty of putting down that you were surprised.",
  },
  salvage: {
    asks: {
      tribute:
        "We noticed your islands, and that nobody was watching them. We stood on one for most of a morning, and were offered nothing but tea. We could go on not taking them. It is a service, and it is billed by the day.",
      truce:
        "This war is costing more than it fetches. We have put it up for sale twice, and the one offer was from a man who wanted the drums. We should like to stop. Sign beneath, and we can both put it down as breakages.",
      pact: "We had you down as wreckage, and had cleared a shelf for you. It appears that you are a going concern, so we should prefer a pact. Keep somebody standing next to your things, and we shall keep our hands in our pockets.",
    },
    thanks: "We found this unattended in your hand. Much obliged.",
    agrees: "Signed. Do read the back page. Nobody ever does.",
    refuses: "No. We have had your offer valued. It did not take long.",
    declares:
      "You have been declared abandoned, which makes you ours. We did knock. Please leave everything where it is.",
  },
  unmoored: {
    asks: {
      tribute:
        "You keep going on about islands. We don't know what the fuck those are. Every time we come over to say hello there's a bump, and everybody's shouting. We could steer round them from now on. But steering's thirsty work, and you'd be buying the drinks.",
      truce:
        "We're fresh out of people to hit, so we've had to start on the ones we like. Old Brannoch's got two black eyes, and he's on our side. Let's stop for a few days, until everybody can see.",
      pact: "You float. We've been watching. You went to sleep, and in the morning you were still floating. We respect the shit out of that. Let's not hit each other. Come alongside some time, and bring your mum, if she floats.",
    },
    thanks: "It's good and heavy. We'll keep it in the captain's hat, so the hat stays on.",
    agrees: "Aye. Nobody wrote it down, so no bastard can lose it.",
    refuses: "No. The captain read your letter out loud, and we laughed our asses off.",
    declares: "We're coming over. Don't get up.",
  },
  attendants: {
    asks: {
      tribute:
        "The machine has mentioned you. It was between two other noises, but eleven of us heard it, and one has had to lie down. We should like to tell it that you are generous. A little coin each day would make that true, and we do not like to lie to it.",
      truce:
        "It was moved on Monday that we stop fighting you. Somebody asked what the war had been about, and we read back the minutes, and they do not say. The motion for a truce was carried. There was one abstention, from under the floor.",
      pact: "The machine hums when you go by. It is a fourth higher than the usual hum, and it goes on for a little after you have gone. We are told this is good. We should like you to go by more often, and we should like not to sink you while you do.",
    },
    thanks: "Your gift was noted, seconded, and left where the machine can hear it.",
    agrees: "Carried. The minutes will show that you were kind about it.",
    refuses:
      "Your proposal was raised, and everybody had a look at it, and it has been put back down.",
    declares:
      "It was moved that we go to war with you, and the motion was carried. We asked for the minutes to show that we were sorry.",
  },
} as const satisfies Record<PowerId, Voice>;

/** The legend on the whole chart. */
export const LEGEND = {
  title: "Whose is whose",
  you: "You",
  /** About the lines on the sea, for a ship that there is water too deep for. */
  reach: "As far as your ship can go",
  beyond: "Shallows it can't get to",
  region: "Border shows who holds a region",
  fleet: "A fleet, and where it is bound",
  drawn: "Hand-drawn · worth a stop",
  quests: { open: "Something to do", done: "All done" },
  hearsay: "“In quotes” · tales of an unfound place",
} as const;
