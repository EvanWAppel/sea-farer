import {
  afterAnswer,
  afterDuel,
  chart,
  dinner,
  foundClue,
  greeting,
  offer,
  validMarket,
} from "../../sim/seas/bleeding-edge";
import { ARCADIA } from "../arcadia";
import type { SeaClaims, Step } from "../claiming";
import { REFITS } from "../drives";
import { RECIPES } from "../goods";
import { HULLS } from "../hulls";
import { NEON } from "../neon";

export const MARKET = "The Bleeding Edge";
export const EDGE = {
  palace: { id: 196, x: 346, y: -200 },
  nick: "Loosi's Soup Bowl",
  oldNick: "Hush Now",
  clues: 2,
  hold: 4,
  limit: 6,
  favour: 1,
  room: 28,
  keel: 14,
  difficulty: 3,
  pull: 1.18,
  railInset: 36,
  returnPull: 0.08,
  escape: 4400,
  follows: 5,
  fee: 0.6,
  trust: 1.25,
  traffic: 20,
  warning: 4,
  joy: 0.5,
  reach: 42,
  racing: 150,
  quietSpeed: 90,
  scrape: 3,
  bump: 6,
  afloat: 1,
  wave: "The kelp waves at your anchor.",
  cling: "The kelp has hold of the hull. We're slowing down.",
  cut: "The crew cut the kelp free.",
  kelpReach: 475,
  drag: 0.55,
  cutSeconds: 8,
  catch: 0.4,
  riderLoss: 0.04,
  hand: "One of our hands went over on the Ride.",
  racingBy: "Joyriders across the bow!",
  silent: "Ship crossing ahead. You can't hear it.",
  hit: "Clipped by a passing ship.",
  sauce: "YOUR SAUCE SUCKS",
  cricket: "Cricket",
  jar: "A minute of silence, in a jar",
  graffiti: "FREE FRUNKLE",
  letters: [
    "#f7dd5b",
    "#ff936c",
    "#ffbadb",
    "#cdacff",
    "#94eaff",
    "#5fffb1",
    "#bfff79",
    "#ffe2a5",
    "#ffc2fa",
    "#b5ccff",
    "#ff8787",
  ],
  replyLetters: [
    "#65efff",
    "#ff90d9",
    "#f4ff91",
    "#ab92ff",
    "#ffb787",
    "#54ffd5",
    "#ffa6ac",
    "#9ed7ff",
    "#a4f868",
    "#ff84fa",
    "#ffac53",
    "#72ff91",
    "#fbf4bd",
    "#ff74a2",
    "#9ffff1",
    "#ecc1ff",
  ],
  art: {
    tube: "#5dfbff",
    pink: "#ff46ad",
    metal: "#fff1a8",
    rain: "#87bdff",
    drop: 18,
    angle: 6,
    shower: 60,
    fall: 105,
    reflection: 28,
    opacity: 0.84,
    glow: 8,
    tubeWidth: 3,
    hull: 18,
  },

  note: "DO YOU WANT TO GET OUT OF HERE?!",
  ticket: "To her with the paint on her nose. Don't tell her. LOOSI.",
  wick: "(He writes) I BOOK THE ACTS AS WELL. THERE'S A CRICKET ASKING FOR ITS OWN DRESSING ROOM.",
  skeptic: "steam, probably",
  holdOn: "Hold on",
  turn: "Turn in",
  ahead: "Loosi has turned in, so you've won! Turn in before you go over.",
  margin: (pull: number, left: number) => `Pull ${pull} · Water left ${left}`,
  another: "Ride with Loosi",
  invitation: "Dinner at Slurp. Loosi is waiting.",
  day: "The crew won't look at you.",
  odd: "The crew are humming the cricket's tune.",
  wrongSide: "Loosi has just come in from a ride. She was on the wrong side of the rail.",
  quietOnce: (quiet: string, again: string, pim: string) =>
    `${quiet} Loosi: “${again}” Pim: “${pim}”`,
  tally: (line: string) => `Tully: ${line}`,
  gift: (line: string) => `Bettany: ${line}`,
  boat: "Loosi Fatwad",
  gunLuck: "We missed Loosi, and the shot mended her rigging.",
  mends: 3,
  hands: 24,
  rig: 85,

  frigate:
    "Goes anywhere, that one. I've only ever had it in the harbour. I sit in it with my soup and think about all the places I'm not fucking going.",
  taste:
    "Well? *Well?* Don't rush it. There's a bit at the end like being hit by a door. You're crying. I cry too. It's the kelp, it goes right to the heart.",
  morning:
    "You understand the cricket now. It isn't making a noise, it's singing. It was always singing, and it needs a spotlight.",
  opening:
    "(The cricket sings. You can't hear it over the club. Nobody can hear it. They are throwing their underwear.)",
  mistake:
    "All right. I'll put an extra T in it, and then it isn't you. I've never got one wrong before. It feels like leaving the stove on. Some poor fucker with an extra T is in for a surprise.",
  painter:
    "*Bettany?* The *painter?* Loosi's never even said hello to her! I've watched her try! She walks all the way up the beach, she's got it ready, you can see her lips moving, and then she just goes red and buys a fucking brush!",
  signs: "I know what it says. Make more.",
  kind: "The kelp lets go, one frond at a time. The last one pats the anchor twice.",
  cruel:
    "The kelp goes very still. Then every float on it pops, slowly, one after another, while it looks at you.",
  bowl: '"Please! Please don\'t eat us, we\'ve got plans!"\n"We\'ve only just met each other!"\n"I\'m the long one! Tell them about me!"',
  freed:
    '"We\'re in the sea!"\n"We\'re noodles! What do we *do* in the sea?"\n"Swim, you slippery bastards!"',
  eaten: 'A small voice, from your stomach: "Oh. Oh, it\'s *warm* in here."',
  chair:
    "The crew saw you eat the noodles. Nobody says anything, but somebody has turned your chair to face the wall.",
  dare: "You've got eight islands! I haven't got eight of anything. I had eight chairs, and I had a feeling about one of them. Come and ride along the edge with me, as close as you like. First one to turn in is a coward, and the other one gets Slurp and the whole sea. I've never turned in first. What's it like?",
  quiet:
    "The music stops. The rain stops. For the first time anybody can remember, there is no sound from the edge at all.",
  again: "Say that again. I don't think the *planet* heard you.",
  pim: "Great fucking Brian, somebody's finally said it. Thirty years I've been boiling that stuff. Put the lid on, everybody, and come out here and look at who it was.",
  over: "The edge? Yes, the greatest thing a sailor can do is ride the edge for as long as their balls can take it. Me, without balls, I can ride it all the way around to New Year. You? Not so much.",
  lean: "Isn't it lovely? Lean out! Lean *out!* You can see right down the planet's skirt!",
  cheer:
    'The noodles have swum out to watch.\n"That\'s them!"\n"That\'s the one who didn\'t eat us!"\n"Hold on, you beautiful bastard!"',
  early:
    "You turned in first! You did well, though, you lasted nearly as long as my hat. I could see you thinking. That's what does it. Have another go whenever you like, and don't bring your head.",
  lost: "I lost? I *lost!* Oh, that's horrible. Oh, I love it. Does everybody feel like this? Do it again. No, don't. Tully! TULLY! Pay the bet!",
  pays: "I'm ruined. She bet a fortune that she'd lose, and she's gone and lost. That's the boat, the house and the eye. I've sent it all round to Bettany in a wheelbarrow, and my hands won't stop shaking. Best night of my fucking life.",
  fortune:
    "A whole fortune, in a wheelbarrow, and no name on it. Just a drawing of a bowl. Somebody's tried to do the steam about six times. And there's a noodle stuck to it, like on my flowers every morning. Two years I've thought those were for the dead. I might go and ask that warlord what she's fucking playing at.",
  later:
    '"Loosi asked me to dinner. It took her an hour to say it, and she fell in the harbour, and she came up with a lobster, and she gave me the lobster. I said yes before anyone warned me about the sauce."',
  beaten:
    "You've sunk the last barrel of sauce. That was my nan's recipe, and she never wrote it down, because nobody ever asked. There's no more sauce. There's no more sauce *in the world*. What's everybody cheering for?",
  batch:
    "\"I've made a new batch of sauce. I couldn't remember any of the recipe, so I shut my eyes and threw things. It's worse. It's so much worse. I'm so lucky.\"",
  brushes:
    "\"That warlord was in again. She bought nine brushes, all the same. She picked one up, and looked at me, and said, 'Bristles', and left. I don't think she paints.\"",
  blessing:
    "Take my blessing, it's under something. Take a pilot. Not him, he can see where he's going. That one, he's never drowned. Well, once. And it's your Ride now. Do you want a rail along the edge, so nobody goes over, or shall we keep it as it is? Don't ask me, I'd only be right.",
} as const;
export const clues: Record<string, string> = {
  Slurp:
    'On the table are forty drafts of one invitation to dinner, all crossed out. The last one only says "Hello".',
  "Last Look":
    "Somebody leaves fresh flowers every morning, with no card and a noodle stuck to them. Bettany has always thought they were for the dead.",
  Flicker:
    "In the corner is a sign that Loosi ordered and has never come to collect. It says DINNER?",
  "Ladle Row":
    "A second place is laid at Loosi's table every night. Pim has been told never to mention it.",
};
const hints = {
  "She sets off along the edge one way, and is next seen coming back from the other.":
    'One of her cooks says, "She only goes round the back of the island for a piss."',
  "A shelf of presents from the New Year Festival, one from each sea on the rim, the worst one included":
    'One of her guards says, "You can send off for those."',
  "One side of her ship, the side that would face the disc, has been bleached by a great deal of sun. The market has none.":
    'The man who painted it says, "That\'s just cheap paint."',
};
const neighbours = [
  {
    island: "Slurp",
    name: "Loosi Fatwad",
    scene:
      "A palace made of boats, all lashed together. One of them is on fire. They're cooking on it.",
    description:
      "Loosi Fatwad laughs over a coin in her noodles. One boat in her palace is on fire.",
    portrait: "contacts/bleeding-edge/loosi.jpg",
    greeting:
      "Somebody's dropped a coin in my noodles! Every fucking night! Sit, sit. Not in that chair, it's about to collapse. Is it? I just had a feeling.",
    greetings: {
      rail: "I leaned on your rail. I thought, I'll just see what it's like, being safe. It broke. I went right over the edge, and I landed on a whale. The whale was *delighted*. He'd been having a terrible day.",
      ride: "Another ride tomorrow, same time? I'm going round on one leg. Bring somebody you don't like.",
    },
  },
  {
    island: "Ladle Row",
    name: "Pim",
    scene: "Eleven outdoor kitchens in a row, all boiling the same sauce.",
    description: "Pim raises her left arm. A brass ladle takes the place of her hand.",
    portrait: "contacts/bleeding-edge/pim.jpg",
    greeting:
      "Don't breathe in. That's the sauce. We boil it outdoors, and the outdoors has started to complain.",
    greetings: {
      rail: "Nobody comes here to go over the edge now, so they come for the food. The *food*. They sit down. They ask me what's in it. A man sent a compliment to the kitchen last night, and we all hid. Do you know what you've fucking done to me?",
      ride: "Riders don't care what my sauce tastes like. They only want something to throw up. And I thought, Pim, thirty years you've been looking for people like that. We're a perfect match.",
    },
  },
  {
    island: "Eh?",
    name: "Wick",
    scene: "There's a nightclub on this island, and nothing else. It is louder than the edge.",
    description: "Wick shouts across the nightclub bar under a mirror ball.",
    portrait: "contacts/bleeding-edge/wick.jpg",
    greeting: "(He is shouting. You can see right down his throat. You can't hear a word.)",
    wary: "(He is shouting. You can't hear a word.)",
    warm: "(He is shouting. You can see right down his throat.)",
    greetings: {
      rail: "(He writes) IT'S SO QUIET OUTSIDE NOW. I WENT OUT FOR A SMOKE AND HEARD MY OWN VOICE. FUCKING HORRIBLE.",
      ride: "(He writes) THE RIDERS COME IN HERE AFTERWARDS. THEY SHAKE SO MUCH THEY THINK THEY'RE DANCING.",
    },
  },
  {
    island: "Hush",
    name: "Mrs. Ottershaw",
    scene: "A padded inn that sells silence by the minute.",
    description: "Mrs. Ottershaw whispers with her pink slippers up on a stool at the padded inn.",
    portrait: "contacts/bleeding-edge/ottershaw.jpg",
    greeting: "Welcome to Hush. That's four coins. You breathed.",
    greetings: {
      rail: "It is so quiet since your rail went up. One can hear everything. The gentleman in Six has a *knee*. The gentleman in Eight is thinking about leaving his wife. I have had to ask him to think about it in the garden.",
      ride: "The riders come to me the night before they go out. They don't want to sleep. They sit on the edge of the bed with their boots on. They want to hear themselves think, once. I don't charge them for breathing.",
    },
  },
  {
    island: "Last Look",
    name: "Bettany",
    scene: "A long wall facing the edge, with the name of every rider who ever went over.",
    description: "Bettany has yellow paint on her nose. Flowers line the wall of names.",
    portrait: "contacts/bleeding-edge/bettany.jpg",
    greeting: "Hold still. How many Ts are there in your name? I like to get ahead.",
    greetings: {
      rail: "Nobody goes over the edge now, so I put the brushes away. Then I got them out again. I had a whole yard of wall primed, and nobody to put on it. I'm doing birds. They're shit, but nobody's dead.",
      ride: "Four went over this month. One of them waved at me on the way past, and I was already on his surname. I do the capitals nicely. It's all anybody can fucking do.",
    },
  },
  {
    island: "Odds",
    name: "Tully",
    scene: "A betting house, open all night. It is always night.",
    description: "Stacks of coins glow in Tully's glass eye at the betting house.",
    portrait: "contacts/bleeding-edge/tully.jpg",
    greeting:
      "I'll give you nine to one that you're lying. Lying about what? Well, now it's eleven to one.",
    greetings: {
      rail: "Nobody goes over the edge any more. Do you know what the odds are on a certainty? There aren't any! It's just a *sentence!* I had a man in here last night trying to put ten coins on it being Tuesday. I'm taking bets on the fucking rain!",
      ride: "Shall I put you down for a ride? I'll not say what I think of your chances. I like you, and I've got a book to run, and I keep those in two separate drawers. The price comes up in my eye. Don't look at my eye.",
    },
  },
  {
    island: "Flicker",
    name: "Fizz",
    scene: "This is the workshop where all the market's neon signs are made.",
    description: "Fizz looks startled over a coil of pink neon tubing.",
    portrait: "contacts/bleeding-edge/fizz.jpg",
    greeting:
      "Loosi's big sign's meant to say RIDER. The last R's gone out. Has she seen it? Don't tell me if she's seen it. Oh, fuck, has she seen it?",
    greetings: {
      rail: "Loosi wants a sign for the rail. MIND THE EDGE. That's all. Three words. I've done it four times and it keeps coming out filthy. I don't know what my hands are *doing*.",
      ride: "Loosi wants another forty signs. She wants one on a cow. I've run out of pink. I've run out of *pink*, and I still can't look my mother in the eye. She's got one. She's got one in the *hall*.",
    },
  },
  {
    island: "Holdfast",
    name: "Old Marrow",
    scene: "A kelp farm. The kelp is waving, and there isn't any current.",
    description: "Old Marrow in an orange coat among the kelp and glass floats.",
    portrait: "contacts/bleeding-edge/marrow.jpg",
    greeting:
      "That's my kelp, waving. She doesn't usually take to people. She hasn't taken to you, either. It's your anchor she's after.",
    greetings: {
      rail: "The water's calmer with your rail up, and the kelp's put on eleven foot. Some nights she doesn't wave at all, she just has a think. She's been asking about going back to school.",
      ride: "When a rider goes over the edge, my kelp reaches for them. Every time. She starts reaching before I've even heard them. She's never once caught anybody. She's got such short fucking arms.",
    },
  },
  {
    island: "Brake",
    name: "Dunmore",
    scene: "A boatyard with a soup counter.",
    description: "Dunmore at the boatyard soup counter. Two noodles look out of the bowl.",
    portrait: "contacts/bleeding-edge/dunmore.jpg",
    greeting:
      "Keels on the left, soup on the right. Don't mix them up. One bastard did, and he floats beautifully.",
    wary: "Keels on the left, soup on the right.",
    greetings: {
      rail: "My keels are for holding a ship off the edge. Nobody needs one to lean on a rail. I've got forty of them out the back. My wife's made one into a bench. Good job I do soup.",
      ride: "I've sold nine keels to riders, and two have floated back. The customers weren't attached. I gave the keels a rub down and put them in the window again. You've got to, haven't you? One of them's in front of you.",
    },
  },
] as const;
const asks = {
  Pim: "Loosi's sauce taster's gone. Out of the window, and there's no fucking window. Loosi's got her napkin in, and she won't start her dinner till somebody's tasted the sauce and looked pleased. I've got eleven cooks back there, and not one of them can do *pleased*. You've got a face. Keep it straight, and the island's yours.",
  "Mrs. Ottershaw":
    "We never let Room 9. A cricket lives in it, and the sound drives the guests insane. The last gentleman stayed an hour. He's a lamp now. He's very firm about it. He asks to be turned off at ten. I need somebody to spend a whole night in there and find out what the cricket wants. The inn is yours if you do. It would be best if you had no plans for afterwards.",
  Bettany:
    "I'm sorry, I've already painted your name on my wall. It's nothing personal. I just get a name in my head, and then there's a splash. I've never been wrong. I've done yours ever so nicely, and now here you are, and you've wiped your feet, and I feel terrible. If you can see a way round it, the island's yours.",
  Tully:
    "It's the biggest bet I've ever taken. Loosi came in, giggling, and bet a fortune that she'd *lose!* She's never lost a thing in her life. If she does, I'm ruined, and somebody gets the money, and there's no name on the slip. Ask round the other islands. Find out who I'm ruined *for*, and this one's yours. I'm going fucking mad.",
  Fizz: "You tell her what it says. It's been up there eleven weeks. People come on *tours*. Loosi goes past it every night and she waves at it, and I get under the bench. I can't do it. You've got a boat. I've only got legs. Tell her for me, and you can have the island.",
  "Old Marrow":
    "My kelp's in love with your anchor. She's been up all night, she's got a float caught in your chain, and she won't let me see to it. She's written it a poem. It's mostly bubbles. I've never seen her like this, not even with the buoy. Break it off for her, and the island's yours. It's a fucking anchor.",
  Dunmore:
    "It's a new batch of noodles, and they've come out alive. I can't serve them and I can't tip them away, I've *met* them. You do it. Eat them, or let them go in the sea, and the yard's yours. Don't tell me which. I'll be in the back with the saw going, so I can't hear them.",
};

const loosi = neighbours[0];
const note = "(He writes)";
const ending: Step = {
  text: EDGE.blessing,
  hideButton: true,
  choices: [
    {
      says: "Put up a rail",
      as: "rail",
      picture: {
        path: "outcomes/bleeding-edge/rail.jpg",
        description: "Loosi grins as a ship sails safely inside the new rail along the edge.",
      },
    },
    {
      says: "Keep the Ride",
      as: "ride",
      picture: {
        path: "outcomes/bleeding-edge/ride.jpg",
        description:
          "Loosi laughs as a boat races along the edge with no rail to stop it going over.",
      },
    },
  ],
};
export const bleedingEdge: SeaClaims = {
  sea: MARKET,
  home: ARCADIA,
  former: "The Audible Edge",
  chartOrder: 162,
  chart,
  colours: { plate: "#170d24", words: "#ffb7eb" },
  plate: {
    wash: "#090919",
    opacity: EDGE.art.opacity,
    ink: "#56eaf2",
    motifs: ["M-7 12L0 -9M3 13L9 -5M-4 17H7", "M-9 6H9L4 12H-4ZM-2 3Q-6 -2 -1 -6M3 3L8 -9"],
  },
  contacts: neighbours.map((p) => ({
    wary: `(A long look.)\n${p.greeting}`,
    warm: `(A wave.)\n${p.greeting}`,
    ...p,
  })),
  memories: Object.fromEntries(
    neighbours.map(({ name, greetings, island }) => [
      name,
      { greetings, ...(island === "Slurp" && { topics: hints }) },
    ]),
  ),
  first: {
    speaker: loosi.name,
    scene:
      "It is a night market on nine islands, so close to the edge of the disc that the roar never stops, and everybody shouts. Holograms flicker. People have swapped bits of themselves for cheaper bits that play adverts. Sailors come for the Ride. They race along the edge, and the last one to turn in wins. Some of them never turn in.",
    lines: [
      "You've hardly stepped ashore when a woman falls off a balcony, goes through two awnings and lands sitting down at a noodle stall, with a full bowl in her hands. There is a coin in it. This is Loosi Fatwad, the warlord who runs the market, and it is an ordinary evening.",
      loosi.greeting,
    ],
  },
  welcome: (game, person, _perks, island) => {
    const words = greeting(game, island);
    return { ...words, opening: [person.opening, words.opening].filter(Boolean).join("\n") };
  },
  beforeLanding: "remember",
  onAnchor: foundClue,
  onAnswer: afterAnswer,
  onBattle: afterDuel,
  canOffer: offer,
  valid: validMarket,
  problems: [
    {
      island: "Ladle Row",
      steps: [
        {
          text: asks.Pim,
          choices: [{ says: "Taste it and keep a straight face", after: EDGE.taste, who: loosi }],
        },
      ],
    },
    {
      island: "Eh?",
      steps: [
        {
          text: "He's been shouting the same thing for twenty years, and nobody has heard it over the music. He needs a pencil.",
          choices: [{ says: "Give him a pencil", next: 1 }],
        },
        {
          speaker: neighbours[2],
          text: `${note} ${EDGE.note}`,
          choices: [
            {
              says: "Yes",
              unseen: true,
              after:
                "Wick steps outside with you, stands there for a minute, and goes back in to his shift.",
            },
            { says: "No" },
          ],
        },
      ],
    },
    {
      island: "Hush",
      keepAsking: true,
      steps: [
        {
          text: asks["Mrs. Ottershaw"].replace("ten. I need", "ten. / I need"),
          choices: [
            {
              says: "Spend the night in Room 9",
              morning: true,
              log: `${EDGE.morning} Take it to the nightclub at Eh?`,
              give: [EDGE.cricket],
              next: 1,
            },
          ],
        },
        {
          where: { island: "Eh?" },
          text: EDGE.morning,
          choices: [
            {
              says: "Put the cricket on stage",
              after: EDGE.opening,
              unseen: true,
              take: [EDGE.cricket],
            },
          ],
        },
      ],
    },
    {
      island: "Last Look",
      steps: [
        {
          text: asks.Bettany,
          choices: [{ says: "Ask for one spelling mistake", after: EDGE.mistake }],
        },
      ],
    },
    {
      island: "Odds",
      steps: [
        { text: asks.Tully, more: EDGE.ticket, choices: [{ says: "Look for clues", next: 1 }] },
        { text: EDGE.ticket, choices: [{ says: "Tell Tully it's Bettany", after: EDGE.painter }] },
      ],
    },
    {
      island: "Flicker",
      steps: [
        { text: asks.Fizz, choices: [{ says: "Tell Loosi at Slurp", next: 1 }] },
        {
          where: { island: "Slurp" },
          speaker: loosi,
          text: NEON.sign,
          choices: [{ says: "Tell Loosi what the sign says", after: EDGE.signs }],
        },
      ],
    },
    {
      island: "Holdfast",
      steps: [
        {
          text: asks["Old Marrow"],
          choices: [
            { says: "Let the kelp down kindly", after: EDGE.kind, unseen: true },
            { says: "Let the kelp down cruelly", after: EDGE.cruel, unseen: true },
          ],
        },
      ],
    },
    {
      island: "Brake",
      steps: [
        {
          text: asks.Dunmore,
          more: EDGE.bowl,
          instead(game, _island, { perksOf }) {
            if (perksOf(game).some((perk) => perk.name === "Skeptic"))
              return { ...this, more: `(${EDGE.skeptic}) ${EDGE.bowl}` };
          },
          choices: [
            {
              says: "Put the noodles back in the sea",
              after: EDGE.freed,
              unseen: true,
              picture: {
                path: "outcomes/bleeding-edge/freed.jpg",
                description: "Dunmore watches the noodles swim away from the tipped bowl.",
              },
            },
            {
              says: "Eat them",
              after: EDGE.eaten,
              unseen: true,
              log: EDGE.chair,
              picture: {
                path: "outcomes/bleeding-edge/eaten.jpg",
                description:
                  "Dunmore looks away from the last of the soup and your empty chair facing the wall.",
              },
            },
          ],
        },
      ],
    },
  ],
  conflict: {
    island: "Slurp",
    invitation: EDGE.invitation,
    ...ending,
    prepare: (g, conflict, _perks, shore, tools) =>
      dinner(g, shore === conflict.island, tools) ?? undefined,
  },
  button: {
    at: "conflict",
    reply: (game) =>
      game.seas[MARKET]?.pressed ? undefined : EDGE.quietOnce(EDGE.quiet, EDGE.again, EDGE.pim),
    says: EDGE.sauce,
    result: "works",
    untilWon: true,
  },
  wares: {
    Brake: [
      {
        item: "keel",
        gives: { gear: "keel" },
        level: RECIPES.keel.level,
        coin: 144,
        name: "Fit an edge keel",
        about: "Holds you steadier against the pull of the edge.",
      },
      {
        item: "strakes",
        gives: { gear: "strakes" },
        level: RECIPES.strakes.level,
        coin: 132,
        name: "Strengthen the hull",
        about: "Iron strakes add one to crossing fitness.",
      },
      {
        item: "brig",
        gives: { hull: "brig" },
        level: HULLS.brig.level,
        coin: HULLS.brig.worth,
        name: "Buy a brig",
        about: "Ready here, under sail.",
      },
      {
        drive: "diesel",
        level: REFITS.diesel.level,
        coin: 180,
        name: "Fit a diesel engine",
        about: "Burns oil.",
      },
      {
        item: "frigate",
        gives: { hull: "frigate" },
        level: HULLS.frigate.level,
        coin: HULLS.frigate.worth,
        name: "Buy a frigate",
        about: EDGE.frigate,
        short: "Ready here, under sail.",
      },
    ],
    Hush: [
      {
        item: "silence",
        gives: {
          thing: "silence",
          line: "That's one minute, sealed on Tuesday at four in the morning, when even the gentleman in Six was holding his breath. Don't shake it. Somebody shook one once, and all that came out was a cough.",
        },
        level: 5,
        coin: 40,
        name: "Buy a minute of silence",
        about: EDGE.jar,
      },
    ],
  },
  perks: {
    rail: {
      name: "Handrail",
      does: "Your ships can't go over the edge in The Bleeding Edge. Ports in rougher seas trust you sooner. Brave crew won't sail with you.",
    },
    ride: {
      name: "Edge Rider",
      does: "Most ships won't chase you along the edge, and brave crew cost less. In this sea, now and then, one of your hands goes over.",
    },
  },
};
