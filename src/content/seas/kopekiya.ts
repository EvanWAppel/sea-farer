import {
  anchorHere,
  beginFiles,
  business,
  catchFolder,
  checkBerth,
  conflictHere,
  finishHere,
  greet,
  mark,
  valid,
} from "../../sim/seas/kopekiya";
import { receive } from "../../sim/seas/things";
import type { Answer, SeaClaims, Step } from "../claiming";
import { REFITS } from "../drives";

export const SEA = "Kopekiya";
export const RULES = {
  catches: 3,
  coal: 4,
  price: 1,
  fine: 12,
  trust: 10,
  hire: 0.75,
  hesitate: 0.5,
};
export const hosts = [
  {
    island: "Blankograd",
    former: "The Breathing Ear",
    scene:
      "A tower that climbs into the clouds. Nobody has ever been to the top floor. It just keeps going.",
    name: "Odarka",
    wary: "Please wait outside.",
    warm: "Please come straight in.",
    portrait: "contacts/kopekiya/odarka.jpg",
    description: "Odarka clutches a bundle of files below a tower that disappears into cloud.",
    greeting: "The top floor will see you when it is found.",
    after:
      "Shoes are reinstated, as of nine o'clock. Anybody who was wearing them before nine should come forward. The department thanks you, and has opened a file on you. It is a slim one. They always are, at first.",
    organized:
      "Everything is where it should be. I asked for a pencil this morning, and there was a pencil. I had to sit down. I am still cold, but I am cold alphabetically.",
    forged:
      "The order appears to be in order. It has three signatures, and one of them is mine, and I do not remember it. I signed for my own filing cabinet. We had been together for twenty-six years. It was very warm.",
  },
  {
    island: "Nakhod",
    former: "The Smiling Choir",
    scene: "The lost property office, which is itself hard to find",
    name: "Fenya",
    wary: "Leave it on the desk.",
    warm: "I'll keep it in my hand.",
    portrait: "contacts/kopekiya/fenya.jpg",
    description: "Fenya shows her empty hands in the lost property office.",
    greeting: "I had it in my hand. Then I had only my hand.",
    after:
      "I had looked everywhere except the sea. I had filled in a form to say that I had looked in the sea. I should like that form back, if you come across it.",
    organized:
      "There is nothing left to lose. I come in every day and check. Yesterday I put my gloves down somewhere on purpose, and by lunch they had been returned to me, with a number.",
    forged:
      "I was about to report them all missing. I had the form, and no desk to fill it in on, because we had burned the desk. Then somebody gave me soup, and it was hot. I had forgotten that about soup.",
  },
  {
    island: "Sapog",
    former: "The Breathing Hill",
    scene: "A boot factory with nothing to make",
    name: "Tolko",
    wary: "Mind the splinters.",
    warm: "Come and see the factory.",
    portrait: "contacts/kopekiya/tolko.jpg",
    description: "Tolko scowls with one bare foot up on a crate in the boot factory.",
    greeting:
      "Forty thousand boots a year, this place made. Now I make forty thousand of fuck all, and I've got a splinter.",
    after:
      "Look at them! Come here, look at them! Left one, right one, left one, right one, the whole bastard concept! I walked to the end of the yard and back and I didn't say 'ow' once.",
    organized:
      "Every boot's got a number now. I've got a boot for every man on this island, and he can have it in spring, when it's been counted. My toes are blue, but they've got numbers as well.",
    forged:
      "First time in my life I've taken my boots off because I fucking wanted to. I sat there by the boiler and I looked at my own feet. They're not bad feet. Nobody's ever said.",
  },
  {
    island: "Pechat",
    former: "The Awake Hand",
    scene: "The stamp works",
    name: "Grisha",
    wary: "Keep your hands clear.",
    warm: "Go on. Have a stamp.",
    portrait: "contacts/kopekiya/grisha.jpg",
    description: "Grisha rests his hand on the approval stamp between piles of forms.",
    greeting: "Approved. Next. Was that your hand? Approved.",
    after: "Shoes? Didn't read it. Approved.",
    organized:
      "It comes in the right order now. I used to get a divorce and then a goat and then a bridge. It gave the day a shape. Approved. Approved. Great Brian. Approved.",
    forged:
      "Did I approve that? Somebody said it was me. I approve fucking everything. I've approved floods. Is that why it's warm? I did a warm one?",
  },
  {
    island: "Ochered",
    former: "The Inverted Relative",
    scene: "One queue, round the whole island",
    name: "Lyuda",
    wary: "The back's that way.",
    warm: "Stand here by me.",
    portrait: "contacts/kopekiya/lyuda.jpg",
    description: "Lyuda in a yellow scarf with a queue winding round the island behind her.",
    greeting: "Maybe we're waiting for shoes.",
    after: "I know it's important.",
    organized:
      "It moved! I'd got my foot up and everything. Forty years, and I thought, here we go, Lyuda, this is it. No. No, somebody sat down.",
    forged:
      "They've put a stove in the queue. He's behind me. He's very quiet, he's very good company, and he lets people warm their hands. I've not lost my place.",
  },
  {
    island: "Kopirka",
    former: "The Inverted Tooth",
    scene: "Three identical towns",
    name: "Osip, Osip and Osip",
    wary: "No. No. Certainly not.",
    warm: "Come in. Come in. Come in.",
    portrait: "contacts/kopekiya/osips.jpg",
    description: "Osip, Osip and Osip in matching scarves in front of three identical towns.",
    greeting: "Welcome. Welcome. Welcome. Sign all three of us.",
    after: "Two shoes. Two shoes. Two shoes. We checked each other.",
    organized: "We have been consolidated. We have been consolidated. Nobody's told me.",
    forged: "Warm. Warm. Fucking roasting, actually.",
  },
  {
    island: "Kotel",
    former: "The Other Relative",
    scene: "A vast boiler, never lit",
    name: "Marfa",
    wary: "Leave the shovel.",
    warm: "Here. Have the shovel.",
    portrait: "contacts/kopekiya/marfa.jpg",
    description: "Marfa holds a spotless shovel beside an unlit boiler.",
    greeting:
      "Thirty years a stoker and never stoked. Go on, hold the shovel. Everyone likes the shovel.",
    after:
      "Shoes are good. I'm not saying a word against shoes. I've got them both on. You know what else is good? Fire. So I've heard.",
    organized:
      "Approved for spring, it says. Stamped and everything. I've read it to the boiler. Thirty winters, and they've given me a day when the birds are out. What the fuck do I want with a boiler in spring?",
    forged:
      "Listen to her go! She coughed, and she spat a bird out, and then she *went!* My mum was a stoker, and she never lit it, and her mum was, and she never. Thirty years I've waited to get this fucking filthy!",
  },
  {
    island: "Slukh",
    former: "The Unfinished Witness",
    scene: "Everyone is listening",
    name: "Yegor",
    wary: "I'm writing this down.",
    warm: "Speak up. I've got a fresh page.",
    portrait: "contacts/kopekiya/yegor.jpg",
    description: "Yegor listens with a pencil behind his ear. People lean out of windows to hear.",
    greeting: "You said 'It's cold.' You said it twice. I've put you down as a complainer.",
    after:
      "When your shoes came back you said a word. I had to look it up. Then I had to ask my sister, and now she isn't speaking to me. It's the best thing I've written down since autumn.",
    organized:
      "We've got an index now. I can find anything anybody ever said about a cabbage. You're under B, for boring. I did try you under other letters.",
    forged:
      "They burned my notes. Eleven years of other people's conversations. I knew what everybody had for supper, and I never once got asked. So how are you? No, really, I've no fucking idea.",
  },
  {
    island: "Nul",
    former: "The Unfinished Hand",
    scene: "Abolished by decree, still there",
    name: "Zoya",
    wary: "The dead are out.",
    warm: "I've put the kettle on.",
    portrait: "contacts/kopekiya/zoya.jpg",
    description: "Zoya smiles over her glasses at a desk set with pens, sealing wax and tea.",
    greeting: "I died in spring, it's in the file. Best thing that ever happened to me. Tea?",
    after:
      "The dead don't get shoes. It's in the definition now, they've put it in, it was that bitch in Annexes. I had to forge the left one. It's very good. It squeaks and everything.",
    organized:
      "You found my file while you were tidying. Lovely job. Straight edges. I'm alive again, you tit. I owe eleven years' tax, and there's a man I married in my second year of being dead, and he's going to be fucking furious.",
    forged:
      "They burned my death certificate with the rest. I stood and watched, I held my hands out to it. Best work I ever did, that. I went up a treat.",
  },
];
export const words = {
  boots:
    "Forty thousand left boots. Here's the order. Stamped. So I made them, I'm a professional. And I thought, well, the right ones'll be on the next sheet, and there wasn't a next sheet. I walked to Blankograd, hopping, and I asked. They said there was no call for them. No fucking *call* for them! Get me a correction, and get it past Grisha, and I'll give you the whole fucking factory.",
  arrest:
    "I'm under arrest. It was in the pile. There was a name on it, and I thought, poor bastard, and then I'd stamped it. Two men came round. I approved them as well. I can't stop you, I can't stop me. Somebody would have to write one that says to let me go, and I can't say anything about that, because I haven't read it. Next.",
  queue:
    "Stand here. Don't move. If it moves, you move. That one'll tell you he's only asking a question, and he isn't. That one's got a cousin. I've not sat down since I was nineteen, and I only want ten minutes, I want to go and look round the corner. If anybody asks, you're me.",
  osips: "There are four of us. There are three of us. One of us is lying. It's him.",
  light:
    "Coal, I've got. Look at it. Boiler, I've got. Shovel, name on the handle. And every time I get a match anywhere near her, out it goes. I've tried it with my back to her. I've tried it pretending I wasn't going to. All I want is a fucking light.",
  notes:
    "It's all weather and knees. That's what nobody tells you, when you go in for listening. You think it'll be plots. Eleven years of weather and knees. There's a man on the corner says 'mustn't grumble', and then he grumbles, and I have to write down both. Say something filthy, I'm begging you.",
  funeral:
    "It's only a small funeral. There's an inspection on, and it says here that nobody came to the first one, and they think that's suspicious. I've got a box, and some onions for the crying. You'll say a few words. You never met me, so keep it nice.",
  out: "That's never the draught. I know that draught, I've known it thirty years. Draughts don't fucking giggle.",
  gone: "It took a suitcase. Did you see? It had a suitcase packed. It was all ready by the door. So that's what *it's* been lying there thinking about, all this time. Well, now I feel bad.",
  heckle: "Louder! They can't hear you at the back, and I'm at the front, and I'm fucking dead!",
  offer:
    "You've got the look of somebody who's going to be asked for paperwork. By somebody with a big chair. Sit down. What have you done? Not what you'll *say* you've done. I get enough of that from me.",
  writing:
    "And this is all *true?* All of it? You did that, and then you did *that?* And you're not going to change the dates? I've never done a real one. I feel fucking *dirty*.",
  hand: "There. It's got your name on it, and it's the right name. I checked it twice and I hated every minute. I've a reputation. Don't tell anybody I did this.",
  first:
    "Please do not be alarmed. The document that defines shoes has been lost. I had it on Monday. Until it is found there are no shoes, and there is some doubt about Monday. Kindly look at your feet.",
  conflict:
    "There are more files than there is building. Yesterday I opened a drawer and there was a corridor in it. I went along it for some time. There was a desk, and a woman at it, and she asked me whether I had come about the heating. Please help me.",
  order:
    "By order of the relevant authority, all files are reclassified as heating fuel, effective immediately, including this one.",
  papers: "Papers. Not those papers.",
  neither:
    "The form has two boxes. You are in neither. Therefore I have not stopped you. Good day.",
  blank:
    "Approved. What is it? It's blank. Is it? Well, it's approved. Whatever you write on that has already been allowed. Don't tell me what you put. I'd only have to approve it.",
};
export const notices = {
  found: "A folder in the net. SHOES. Take it to Fenya at Nakhod.",
  bare: "Bare feet, all hands.",
  back: "Shoes are back on every foot.",
  stamp: "Grisha stamps your hand. APPROVED.",
  pilot: "The pilot light stays lit. The boiler stays cold.",
  osip: "Osip",
  spare: "Osip joins the crew.",
  papers: "Take the order to the Osips at Kopirka.",
  forge: "Go to Zoya at Nul.",
  copies: "Take the three copies to Grisha at Pechat.",
  file: (names: string[]) =>
    names.length ? `Missing files at ${names.join(", ")}.` : "Take the files to Blankograd.",
  resume: (name: string, claims: string[], losses: number) =>
    [name, "Islands claimed", claims.join(", ") || "None", "Ships lost", losses].join(" · "),
  approved: "APPROVED",
  inspector: "Inspector",
  explain: "Talk your way out",
  fine: (n: number) => `Fine of ${n} coin.`,
  dismissed: "Good day.",
  wrong: "The resume isn't those papers either.",
  short: "Busy.",
  ice: "Ice against the hull.",
};

export const files = ["Nakhod", "Ochered", "Slukh"];
export const fileStep = (island: string, left: string[]): Step => ({
  where: { island },
  text: "A missing file.",
  choices: [
    {
      says: "Take the file",
      after: notices.file(left.filter((name) => name !== island)),
      act: (g) => beginFiles(g, island),
    },
  ],
});
export const filed: Step = {
  where: { island: "Blankograd" },
  text: "The heating form turns up.",
  choices: [
    {
      says: "File the papers",
      as: "organized",
      log: "Heating approved for spring.",
      picture: {
        path: "outcomes/kopekiya/spring.jpg",
        description: "Odarka holds up the approved heating form beside a frozen radiator.",
      },
    },
  ],
};
export const forge: Step[] = [
  {
    where: { island: "Nul" },
    text: words.order,
    choices: [
      {
        says: "Write the order",
        after: notices.papers,
        act: (g) => mark(g, "written", notices.papers),
      },
    ],
  },
  {
    where: { island: "Kopirka" },
    text: words.order,
    choices: [
      {
        says: "Make three copies",
        after: notices.copies,
        act: (g) => mark(g, "copied", notices.copies),
      },
    ],
  },
  {
    where: { island: "Pechat" },
    text: words.order,
    choices: [
      {
        says: "Approve the order",
        after: "Approved.",
        as: "forged",
        log: words.order,
        picture: {
          path: "outcomes/kopekiya/fuel.jpg",
          description:
            "Grisha looks past the stamped order at a bundle of files burning in the stove.",
        },
      },
    ],
  },
];

export const resumeSteps: Answer[] = [
  { says: "Ask for a resume", after: words.offer, act: (g) => mark(g, "offered") },
  { says: "Tell her what you've done", after: words.writing, act: (g) => mark(g, "told") },
  { says: "Take the resume", after: words.hand, act: (g) => mark(g, "resume") },
];
export const show: Answer = {
  says: "Show the resume",
  after: notices.approved,
  act: (g) => mark(g, "approved"),
};
export const blank: Answer = {
  says: "Take a blank form",
  after: words.blank,
  act: (g) => receive(g, "blank"),
};
export const coal: Answer = {
  says: "Buy coal",
  load: { good: "coal", amount: RULES.coal, coin: RULES.price },
};
export const coalPrice = `${RULES.coal} coal for ${RULES.price} coin. Thirty years' worth.`;
const correction = "Correction to the boot order";
function speaker(name: string) {
  const person = hosts.find((host) => host.name === name);
  if (!person) throw Error(`Missing Kopekiya speaker: ${name}`);
  return { name, portrait: person.portrait, description: person.description };
}
const osip = (n: number): Answer => ({
  says: `Osip ${n}`,
  bar: checkBerth,
  log: notices.spare,
  picture: {
    path: "outcomes/kopekiya/berth.jpg",
    description: "One Osip sits on his new bunk while the other three peer in at him.",
  },
});
const retry = (says: string): Answer => ({ says, next: 1, after: words.out });

export const kopekiya: SeaClaims = {
  sea: SEA,
  former: "What the Tide Kept",
  contacts: hosts,
  colours: { plate: "#383e45", words: "#fffdf4" },
  plate: {
    wash: "#9fa6ae",
    ink: "#9c2529",
    motifs: [
      "M-24 -6H24V6H-24Z M-19 0H19",
      "M-30 -9H30 M-30 0H30 M-30 9H30 M-19 -9V9",
      "M-10 -8H10V8H-10Z M-7 0L-2 5L8 -6",
    ],
  },
  beforeClaim: "always",
  first: { speaker: "Fenya", scene: notices.bare, lines: [words.first] },
  combineShores: { from: "The Smiling Witness", onto: "Sapog" },
  onAnchor: anchorHere,
  onFish: catchFolder,
  onAnswer: finishHere,
  valid,
  welcome: greet,
  business,
  canOffer: (g, id) =>
    !g.world.islands.some((i) => i.id === id && i.name === "Nakhod") || !!g.seas[SEA]?.facts.folder,
  wares: {
    Kotel: [
      {
        drive: "steam",
        fittedFirst: true,
        showLevel: false,
        level: REFITS.steam.level,
        coin: 200,
        name: "Fit a steam engine",
        about: "The boiler's spare engine. Burns coal, bitumen or timber.",
      },
    ],
  },
  memories: Object.fromEntries(
    hosts.map(({ name, scene, organized, forged }) => [
      name,
      { topics: { "The island": scene }, greetings: { organized, forged } },
    ]),
  ),
  button: {
    at: { island: "Nakhod", step: 0 },
    says: "BURN IT DOWN",
    result: "refused",
    after: "DENIED: SUBMIT IN TRIPLICATE",
  },
  problems: [
    {
      island: "Nakhod",
      hurt: "contacts/kopekiya/fenya-hurt.jpg",
      keepAsking: true,
      steps: [
        {
          text: "SHOES",
          choices: [
            {
              says: "Hand back SHOES",
              log: notices.back,
              picture: {
                path: "outcomes/kopekiya/shoes.jpg",
                description: "Fenya hugs the dripping folder and stares down at her shoes.",
              },
            },
          ],
        },
      ],
    },
    {
      island: "Sapog",
      hurt: "contacts/kopekiya/tolko-hurt.jpg",
      steps: [
        {
          speaker: speaker("Tolko"),
          text: words.boots,
          choices: [
            {
              says: "Fill in a correction",
              give: [correction],
              next: 1,
              log: "Take the correction to Grisha at Pechat.",
            },
          ],
        },
        {
          where: { island: "Pechat" },
          text: correction,
          choices: [{ says: "Approve the correction", take: [correction], after: "Approved." }],
        },
      ],
    },
    {
      island: "Pechat",
      hurt: "contacts/kopekiya/grisha-hurt.jpg",
      steps: [
        {
          speaker: speaker("Grisha"),
          text: words.arrest,
          choices: [{ says: "Cancel the arrest", after: "Approved." }],
        },
      ],
    },
    {
      island: "Ochered",
      hurt: "contacts/kopekiya/lyuda-hurt.jpg",
      steps: [
        {
          speaker: speaker("Lyuda"),
          text: words.queue,
          choices: [{ says: "Hold her place", next: 1 }],
        },
        {
          text: "One question. One cousin. Both pushing in.",
          choices: [{ says: "Back of the queue", log: "Ten minutes. Lyuda gets her place back." }],
        },
      ],
    },
    {
      island: "Kopirka",
      hurt: "contacts/kopekiya/osips-hurt.jpg",
      steps: [
        {
          speaker: {
            name: "Osip, Osip, Osip and Osip",
            portrait: "contacts/kopekiya/four-osips.jpg",
            description:
              "Four identical Osips in grey hats eye each other across three identical towns.",
          },
          text: words.osips,
          choices: [osip(1), osip(2), osip(3), osip(4)],
        },
      ],
    },
    {
      island: "Kotel",
      hurt: "contacts/kopekiya/marfa-hurt.jpg",
      steps: [
        {
          speaker: speaker("Marfa"),
          text: words.light,
          more: coalPrice,
          choices: [{ says: "Light the pilot", after: words.out, next: 1 }],
        },
        {
          text: "The match goes out.",
          more: coalPrice,
          choices: [
            retry("Try another match"),
            retry("Call the stoker"),
            { says: "Threaten to call the secret police", after: words.gone, log: notices.pilot },
          ],
        },
      ],
    },
    {
      island: "Slukh",
      hurt: "contacts/kopekiya/yegor-hurt.jpg",
      steps: [
        {
          speaker: speaker("Yegor"),
          text: words.notes,
          choices: [{ says: "Say something filthy" }],
        },
      ],
    },
    {
      island: "Nul",
      hurt: "contacts/kopekiya/zoya-hurt.jpg",
      steps: [
        {
          speaker: speaker("Zoya"),
          text: words.funeral,
          choices: [{ says: "Give the eulogy", after: words.heckle }],
        },
      ],
    },
  ],
  conflict: {
    island: "Blankograd",
    prepare: conflictHere,
    hurt: "contacts/kopekiya/odarka-hurt.jpg",
    scene: "Filed for the relevant authority.",
    text: words.conflict,
    choices: [
      {
        says: "Organize it",
        after: notices.file(files),
        as: "organized",
        act: (g) => mark(g, "organizing", notices.file(files)),
      },
      {
        says: "Forge the document",
        after: notices.forge,
        as: "forged",
        act: (g) => mark(g, "forging", notices.forge),
      },
    ],
  },
  perks: {
    organized: {
      name: "Bureaucrat",
      does: "Patrols wave you through. Treaties come more easily. Strangers lose interest. The Unmoored don't file.",
    },
    forged: {
      name: "Firebrand",
      does: "Hands join more cheaply. Officials trust you less. Patrols hesitate.",
    },
  },
};

export const ICE = {
  count: 18,
  radius: 48,
  spacing: 115,
  inner: 330,
  period: 950,
  wear: 5,
  clear: 85,
};
export const FORM = {
  black: "#090909",
  warm: "#ffc35a",
  snow: "#f6fbff",
  edge: "#395975",
  concrete: "#636972",
  shadow: "#343e48",
  font: "monospace",
  flakes: 240,
  fall: 28,
  bar: 80,
  depth: 13,
  tower: 40,
};
export const RESUME = "Zoya's resume";
export const oddOffers = ["painter", "namesake", "auction"];
