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
    line: "You'll want to go left at the big wave. I know they're all big. You'll know it. I drowned there. Lovely spot. I was only gone about a minute, but I got a really good look at the currents.",
  },
  "The Afterglow": {
    giver: "Plongar",
    name: "Mr. Cope",
    line: "Good evening. I'm told I have a wonderful sense of direction. I've always known exactly where I was going. It was something of a shock to get there on a Wednesday.",
  },
  "The Neighbours": {
    giver: "Magda Mostly",
    name: "Hod",
    line: "I'm a quarter dwarf, so I don't like water. I'm a quarter elf, so I don't like you. The goblin bit's already been through your pockets, sorry, that's yours. But the orc bit fucking *loves* a boat.",
  },
  "The Small Hours": {
    giver: "Warlord Grug",
    name: "Crumb",
    line: "Is this it? Is this outside? I've been in that bag since I was nine. You learn to tell where you are by the bumps. That's all sailing is. Bumps. Don't open any fucking curtains.",
  },
  "Blue Murder": {
    giver: "Queen Skathe",
    name: "Sigga",
    line: "She said take a pilot, so I'm a pilot. I've rowed across it. I was cross at the time, so I don't remember a lot, but my arms do. If I start humming, stand somewhere else.",
  },
  "The Place It Breathes Out": {
    giver: "Agnes Hark",
    name: "Nell",
    line: "Sign here. That's for me. One pilot, quiet, in good condition. She wants me back the same. We go in when it breathes in and we come home when it breathes out, and we don't shout 'land'.",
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
    "Back already? That's a day, out and round and home. They all do that. You want somebody who knows the way, and the only ones who know it work for the worst people on the disc.",
  first:
    "That gets you a quarter of the way, and then you'd be a quarter of the way into the deep. I'd get the other three before you thank me.",
  bernard:
    "Four warlords in a row and not one of them's got the other's name right. I've done sandwiches. I've had to do four plates, they won't share a plate. Wave. Go on, wave, they've come all this way to be rude to you.",
  last: ["You'll miss us!", "They won't.", "I said they *might*."],
  crew: "The crew",
  harbourmaster: "The harbourmaster",
  quay: "The quay",
  skip: "Skip",
  mulch: "Mulch",
  skelly: "Skelly",
  note: (who: string, from: string) => `${who}, with a note from ${from}`,
  flue: "The keeper of Flue",
  harbour: (where: string, who: string[]) => `${where}. On the quay, ${who.join(", ")}.`,
  home: (names: string[], last: string) =>
    `${names.join(", ")} look at ${last} and go home. They each know a different quarter of the way. ${last} knows where the other three are wrong.`,
  heard: (who: string, from: string) => `${who} has heard from ${from}.`,
  sauce: "Loosi wrote to say I'd like you. She said that about the sauce.",
  vice: "Keep her straight. If anybody asks, you've never met me. If *I* ask, you've never met me.",
  porch: "They'll tell you how I should've come in. Say thank you. It's quicker.",
  jar: "I'd leave that alone. I can't say why. I knew a man who opened one, and he said it was very well run.",
  join: (name: string) =>
    `${name} stops the ship with the bow in one day and the stern in another.`,
  hat: "Mr. Cope keeps his hat down.",
} as const;
