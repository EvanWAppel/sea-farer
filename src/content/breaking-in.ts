export const LINES = {
  under:
    "Who built this? No, it's good. It's very good. I'm just asking who built it. You had a perfectly nice boat off me. She floated, she had a smell. And now you've gone and bought one with *corners*. No, go on. I'm happy for you.",
  Temmet:
    "That's never going to float. I say that about every ship, mind, even the ones I build. It's only manners. I came eleven days to say it. Look at the size of her. When I met you, you were sat in a fucking *skiff*.",
  Batu: "Where do the horses go? I sold you horses to push a boat with. There's a deck there as long as a field, and nobody's thought of the horses. I'm not being difficult. I've brought one. He's had a long trip, and he'd like to see round.",
  argument: [
    "You can't put a horse on a boat.",
    "You can't put a boat on a horse, either, and nobody's asking you to.",
    "What does that *mean?*",
    "He knows what it means.",
  ],
  Ennan:
    "That's my copper on her bottom. Four hundred sheets. I told the shipyard a price, and they paid it, and I had to go and sit down. If any of it comes off, it was the other bloke's. If it all comes off, I was never fucking here.",
  mother:
    "Is this what my son's been doing? Four hundred sheets of copper for a *boat*, and I've got a pan at home that I can see the floor through. His own mother's boiling an egg in a hat. You tell your captain I want to speak to them. You *are* the captain? Well. Stand up straight.",
  Bev: "I made a cake. It's in the shape of your ship. I did the guns in cherries. Nobody's got to eat it. I just thought that somebody should have made a cake.",
  Dunmore:
    "I've done soup for two hundred. You're meant to smash champagne on a new ship, but I've only got soup, so I smashed that. It makes less of a bang. She's got some on her now. It'll keep the weather off.",
  absent:
    "Not everybody's come. You took an island off one of us, and hurt their hand doing it. I asked if they were coming today. They held the hand up, and they said, tell them I couldn't clap.",
  bureau:
    "There is no blockade. These vessels are resting. You are not approaching. Kindly stop not approaching.",
  salvage:
    "This way in is unattended. It has been claimed by all of these boats. Anything that comes through it will be deemed to have been lost, and we shall be the ones who found it.",
  attendants:
    "Good evening. It is rather late for visitors. We have a bed made up for you, if you would care to turn off your engines and come quietly.",
  nobles:
    "Halt! None may pass, save he be announced! Have you a card? Have you a *trumpet?* Good God. They've just come straight up to us.",
  small:
    "The ships close up in front of you. Nobody fires. Somebody waves you off, quite kindly, the way that you would a dog.",
  ahead: "We're not slowing down! Are we slowing down? Tell me we're fucking slowing down!",
  through:
    "Did you feel that? That was *them*. That was all of them. We went through them like a hangover through a Sunday.",
  back: "They've driven us back. She's holed, and she's sulking, but she's still afloat. Give her a few days and some planks, and we'll have another go. They'll still be there. They've got nowhere fucking else to be.",
} as const;

export const SELLERS = {
  Temmet: "Qarit",
  Batu: "Boroo",
  Ennan: "Erubat",
  Bev: "Stumpage",
  Dunmore: "Brake",
} as const;
export type Seller = keyof typeof SELLERS;

export const SLIP = {
  mother: "Ennan's mother",
  yard: "The shipyard",
  under: (name: string) => `${name} is looking at your new ship from underneath.`,
  launch: (where: string, called: string) =>
    `${where} · The leviathan goes down the slip. Her name is ${called}.`,
};

export const GUARDS = {
  bureau: {
    sea: "The United",
    name: "The Bureau of Levels",
    gear: ["guns", "strakes"],
    colour: "#355573",
  },
  salvage: {
    sea: "Finders Keepers",
    name: "The Perpetual Salvage Company",
    gear: ["guns", "guns"],
    colour: "#983f21",
  },
  attendants: {
    sea: "The Asylum",
    name: "The Attendants",
    gear: ["guns", "muskets"],
    colour: "#806b93",
  },
  nobles: { sea: "Much Obliged", name: "The nobles", gear: ["guns", "chaser"], colour: "#80551b" },
} as const;
export type Guard = keyof typeof GUARDS;
export const BLOCKADE = {
  range: 180,
  back: 160,
  seconds: 4,
  shot: 3,
  afloat: 25,
  remembered: "They remember you breaking their blockade.",
  spacing: 165,
  mark: 13,
  hull: 34,
  pennants: {
    bureau: "M-2 -2V-13H8V-7H0V-2Z",
    salvage: "M-2 -2V-14H8L4 -11L8 -8H0V-2Z",
    attendants: "M-2 -2V-14L9 -9L0 -6V-2Z",
    nobles: "M-2 -2V-15L2 -12L5 -15L8 -12V-7H0V-2Z",
  },
  missing: (seas: string[]) => `Settle ${seas.join(", ")} before ramming a blockade.`,
  need: "Only a leviathan can ram a blockade.",
  run: "Hold full ahead through the line.",
  open: (seas: string[]) => `Open from the deep · ${seas.join(", ")}`,
};
