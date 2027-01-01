import { SHELF, SIGHT } from "./tuning";

export const PILOTS = {
  Greenwood: {
    giver: "Mulch and Skelly",
    name: "Doyle",
    line: "I've done this run two hundred times and I've never seen a thing out there. I'll tell you now what it looked like, so you know what not to ask me about. It had a *hat* on.",
  },
  "The Bleeding Edge": {
    giver: "Loosi Fatwad",
    name: "Spit",
    line: "You'll want to go left at the big wave. I know they're all big. You'll know it. I drowned there. Lovely spot. I was only dead about a minute, but I got a really good look at the currents.",
  },
  "The Afterglow": {
    giver: "Plongar",
    name: "Mr. Cope",
    line: "Good evening. I'm told I have a wonderful sense of direction. All my life I knew exactly where I'd go when I died. It was just something of a shock to get there on a Wednesday.",
  },
  "The Neighbours": {
    giver: "Magda Mostly",
    name: "Hod",
    line: "I'm a quarter dwarf, so I don't like water. I'm a quarter elf, so I don't like you. The goblin quarter's already been through your pockets. Sorry, this is your comb. But the orc quarter fucking *loves* a boat.",
  },
  "The Small Hours": {
    giver: "Warlord Grug",
    name: "Crumb",
    line: "Is this it? Is this outside? I've been in Grug's bag since I was nine. You learn to tell where you are by the bumps. That's all sailing is. Bumps. I'll get you there, only don't open any fucking curtains.",
  },
  "Blue Murder": {
    giver: "Queen Skathe",
    name: "Sigga",
    line: "The Queen said you needed a pilot, so I'm a pilot. I've rowed across the deep. I was cross at the time, so I don't remember a lot, but my arms do. If I start humming, stand somewhere else.",
  },
  "The Place It Breathes Out": {
    giver: "Agnes Hark",
    name: "Nell",
    line: "Sign here. It's a receipt, and it's for me. One pilot, quiet, in good condition. Agnes wants me back the same. We go in when the sea breathes in, and we come home when it breathes out, and we don't shout 'land'.",
  },
} as const;
export type Giver = keyof typeof PILOTS;
export const DEEP = {
  count: 4,
  days: 1,
  line: SHELF.ocean.outer - SIGHT.island,
  warning: (n: number) => `You need a pilot. You have ${n} of 4 blessings.`,
  wave: "That's the same wave. I'm telling you, that's the same fucking wave. I named it this morning. Hello, Susan.",
  land: "Land! Oh. It's that land. It's the one we left. There's the bloke who waved us off, and he's still got his arm up.",
  master:
    "Back already? That's a day, out and round and home. They all do that without a pilot. The only people who've got pilots are the warlords on the rim, and they're the worst people on the disc. Get four of them to give you their blessing, and the last one'll send you somebody who knows the way.",
  first:
    "That's one blessing, and it takes four. One gets you a quarter of the way into the deep, and then you'd be a quarter of the way into the deep. I'd get the other three before you thank me.",
  bernard:
    "That's four warlords come to see us off, and not one of them's got the others' names right. I've done sandwiches. I've had to do four plates, because they won't share a plate. Wave. Go on, wave, they've come all this way to be rude to you.",
  last: ["You'll miss us!", "They won't.", "I said they *might*."],
  crew: "The crew",
  harbourmaster: "The harbourmaster",
  quay: "The quay",
  skip: "Skip",
  mulch: "Mulch",
  skelly: "Skelly",
  note: (who: string, from: string) => `${who}, with a note from ${from}`,
  flue: "The keeper of Flue",
  harbour: (where: string, who: string[]) =>
    `${where}. On the quay to see you off: ${who.join(", ")}.`,
  home: (names: string[], last: string) =>
    `Each of them has brought a pilot. ${names.join(", ")} look at ${last} and go home. They each know a different quarter of the way. ${last} knows where the other three are wrong.`,
  heard: (who: string, from: string) => `There's been a letter about you, from ${from} to ${who}.`,
  sauce: "Loosi wrote to say I'd like you. She says that about her sauce.",
  vice: "Keep her straight. If anybody asks, you've never met me. If *I* ask, you've never met me.",
  porch:
    "In a minute they'll tell you how I should've brought the boat in. Say thank you. It's quicker.",
  jar: "I'd leave that jar alone. I can't say why. I knew a man who got one open, and he said it was very well run in there.",
  join: (name: string) =>
    `${name} stops the ship right on the line. One end of it is at midnight, and the other end is at noon.`,
  hat: "Mr. Cope keeps his hat down.",
} as const;
