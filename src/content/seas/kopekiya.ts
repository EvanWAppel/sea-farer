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
    wary: "Please wait outside. There is a form for coming in.",
    warm: "Please come straight in. I have cleared the files off a chair.",
    portrait: "contacts/kopekiya/odarka.jpg",
    description: "Odarka clutches a bundle of files below a tower that disappears into cloud.",
    greeting:
      "I am Odarka. I run this department. The top floor will see you as soon as anybody finds it.",
    after:
      "Shoes are reinstated, as of nine o'clock. Anybody who was wearing them before nine should come forward. The department thanks you for the folder, and has opened a file on you. It is a slim one. They always are, at first.",
    organized:
      "Everything is where it should be. I asked for a pencil this morning, and there was a pencil. I had to sit down. The heating is approved for spring, so I am still cold, but I am cold alphabetically.",
    forged:
      "Your order appears to be in order. It has three signatures, and one of them is mine, and I do not remember it. I have burned my own filing cabinet. We had been together for twenty-six years. It was very warm.",
  },
  {
    island: "Nakhod",
    former: "The Smiling Choir",
    scene:
      "The lost property office. There used to be a sign to it, but somebody handed the sign in.",
    name: "Fenya",
    wary: "If you have found something, please leave it on the desk.",
    warm: "If you have found something, give it to me. I shall use both hands this time.",
    portrait: "contacts/kopekiya/fenya.jpg",
    description: "Fenya shows her empty hands in the lost property office.",
    greeting:
      "I had the folder in my hand, and then I had only my hand. If you find one marked SHOES, please bring it here.",
    after:
      "I had looked everywhere for that folder except the sea. I had filled in a form to say that I had looked in the sea. I should like that form back, if you come across it.",
    organized:
      "There is nothing left to lose. I come in every day and check. Yesterday I put my gloves down somewhere on purpose, and by lunch they had been returned to me, with a number.",
    forged:
      "I was going to report all those files missing. I had the form, and no desk to fill it in on, because we had burned the desk. Then somebody gave me soup, and it was hot. I had forgotten that about soup.",
  },
  {
    island: "Sapog",
    former: "The Breathing Hill",
    scene: "A boot factory with nothing to make.",
    name: "Tolko",
    wary: "Mind the floor. It's all splinters, and I've found every bastard one of them.",
    warm: "Come in, I'll show you round the factory. Don't touch the big hammer. Oh, go on, then.",
    portrait: "contacts/kopekiya/tolko.jpg",
    description: "Tolko scowls with one bare foot up on a crate in the boot factory.",
    greeting:
      "This place used to make forty thousand boots a year. Now I make forty thousand of fuck all, and I've got a splinter.",
    after:
      "Look at them! Come here, look at my feet! Left shoe, right shoe, left shoe, right shoe, the whole bastard concept! I walked to the end of the yard and back, and I didn't say 'ow' once.",
    organized:
      "Every boot's got a number now. I've got a pair for everybody on this island, and they can have them in spring, when they've all been counted. My toes have gone blue, but they've got numbers as well.",
    forged:
      "I took my boots off last night, and it was because I fucking wanted to. I put my feet up by the stove and had a good look at them. They're not bad feet. Nobody's ever said.",
  },
  {
    island: "Pechat",
    former: "The Awake Hand",
    scene: "The stamp works. Every form in this sea comes here to be approved.",
    name: "Grisha",
    wary: "Keep your hands off the desk. If it's on the desk, I stamp it.",
    warm: "Oh, it's you. Put your hand out. You can have a stamp.",
    portrait: "contacts/kopekiya/grisha.jpg",
    description: "Grisha rests his hand on the approval stamp between piles of forms.",
    greeting: "Approved. Next. Was that your hand? Approved.",
    after: "Shoes? Didn't read it. Approved.",
    organized:
      "The forms come in the right order now. I used to get a divorce, and then a goat, and then a bridge, and it gave the day a shape. Today's all divorces. Approved. Approved. Great Brian. Approved.",
    forged:
      "Burning all the files? Did I approve that? Somebody said it was me. I approve fucking everything. I've approved floods. Is that why it's warm? I did a warm one?",
  },
  {
    island: "Ochered",
    former: "The Inverted Relative",
    scene: "One queue, all the way round the island. Nobody can see the front.",
    name: "Lyuda",
    wary: "The back of the queue's that way.",
    warm: "Come and stand by me. I'll say you only popped out.",
    portrait: "contacts/kopekiya/lyuda.jpg",
    description: "Lyuda in a yellow scarf with a queue winding round the island behind her.",
    greeting: "Maybe we're waiting for shoes.",
    after: "I know it's important.",
    organized:
      "The queue moved! I'd got my foot up and everything. Forty years, and I thought, here we go, Lyuda, this is it. No. No, somebody had sat down.",
    forged:
      "Somebody's put a stove in the queue, right behind me. He's very quiet, he's good company, and he lets people warm their hands. He hasn't tried to push in once. I've still got my place.",
  },
  {
    island: "Kopirka",
    former: "The Inverted Tooth",
    scene: "Three identical towns. Each of them has a sign up to say that it's the original.",
    name: "Osip, Osip and Osip",
    wary: "No. No. Certainly not.",
    warm: "Come in. Come in. Come in.",
    portrait: "contacts/kopekiya/osips.jpg",
    description: "Osip, Osip and Osip in matching scarves in front of three identical towns.",
    greeting:
      "Welcome. Welcome. Welcome. Sign the visitors' book. Sign the copy. Sign the other copy.",
    after: "Two shoes. Two shoes. Two shoes. We checked each other.",
    organized:
      "We have been consolidated into one Osip. We have been consolidated into one Osip. Nobody's told me.",
    forged: "Warm. Warm. Fucking roasting, actually.",
  },
  {
    island: "Kotel",
    former: "The Other Relative",
    scene: "A vast boiler, beside thirty years' worth of coal.",
    name: "Marfa",
    wary: "Leave the shovel alone. It's for people I like.",
    warm: "There you are! Here, have a go of the shovel.",
    portrait: "contacts/kopekiya/marfa.jpg",
    description: "Marfa holds a spotless shovel beside an unlit boiler.",
    greeting:
      "I've been a stoker for thirty years, and nobody's ever let me light the boiler. Go on, hold the shovel. Everyone likes the shovel.",
    after:
      "Shoes are good. I'm not saying a word against shoes. I've got them both on. You know what else is good? Fire. So I've heard.",
    organized:
      "They've found the heating form. Approved for spring, it says. I've read it to the boiler. Thirty winters, and they've given me a day when the birds are out. What the fuck do I want with a boiler in spring?",
    forged:
      "Listen to her go! She coughed, and she spat a bird out, and then she *went!* My mum was the stoker here, and she never got to light her, and nor did her mum. Thirty years I've waited to get this fucking filthy!",
  },
  {
    island: "Slukh",
    former: "The Unfinished Witness",
    scene: "Everyone is listening. There's somebody at every window with a pencil.",
    name: "Yegor",
    wary: "I'm writing this down, and I'm spelling your name wrong.",
    warm: "Speak up. I've got a fresh page.",
    portrait: "contacts/kopekiya/yegor.jpg",
    description: "Yegor listens with a pencil behind his ear. People lean out of windows to hear.",
    greeting:
      "When you got off your boat you said 'It's cold.' You said it twice. I've put you down as a complainer.",
    after:
      "When you got your shoes back you said a word. I had to look it up. Then I had to ask my sister what it meant, and now she isn't speaking to me. It's the best thing I've written down since autumn.",
    organized:
      "My notes have got an index now. I can find anything that anybody ever said about a cabbage. You're under B, for boring. I did try you under the other letters.",
    forged:
      "They burned my notes. Eleven years of other people's conversations. I knew what everybody on this island had for supper, and not one of them ever asked me what I had. So how are you? No, really, I've no fucking idea.",
  },
  {
    island: "Nul",
    former: "The Unfinished Hand",
    scene: "This island was abolished by decree. It's still here.",
    name: "Zoya",
    wary: "There's nobody in. I'm dead. It's on the door.",
    warm: "I've put the kettle on.",
    portrait: "contacts/kopekiya/zoya.jpg",
    description: "Zoya smiles over her glasses at a desk set with pens, sealing wax and tea.",
    greeting:
      "I'm Zoya. I've been dead for eleven years, it's in my file, and nobody can arrest me. Best thing that ever happened to me. Tea?",
    after:
      "The dead don't get shoes. They've put it in the definition now. It was that bitch in Annexes. I've had to forge mine. The left one's very good. It squeaks and everything.",
    organized:
      "You found my file while you were tidying, and now I'm officially alive, you tit. Lovely job, mind. Straight edges. I owe eleven years' tax. And there's a man I married in my second year of being dead, who only said 'till death' because he thought we were past it. He's going to be fucking furious.",
    forged:
      "They burned my death certificate with the rest. I'd forged it myself, best work I ever did. I stood there and held my hands out to it. I went up a treat.",
  },
];
export const words = {
  boots:
    "Forty thousand left boots. That was the order. It was stamped, so I made them, I'm a professional. I thought, well, the right ones'll be on the next sheet, and there wasn't a next sheet. I hopped all the way to Blankograd to ask. They said there was no call for right boots. No fucking *call* for them! So fill in a correction for me, one right boot for every left. Then get it past Grisha at Pechat. He'll stamp anything. Do that, and I'll give you the whole fucking factory.",
  arrest:
    "I'm under arrest. It was in the pile. There was a name on it, and I thought, poor bastard, and then I'd stamped it, and it was mine. Two men came round. I approved them as well. This stamp only says APPROVED, so I can't undo it. Write an order that says to let me go, and I'll approve that. You can put yourself down for the island. I won't read it. Next.",
  queue:
    "I've been in this queue for forty years, and I've not sat down since I was nineteen. I only want ten minutes off, to go and look round the corner. Hold my place, and you can have the island. Stand here. Don't move. If the queue moves, you move. That one'll tell you he's only asking a question, and he isn't. That one'll say he's your cousin. If anybody asks, you're me.",
  osips:
    "There should be three of us. This morning there were four. One of us is the spare. It's him. It's him. It's him. It's him. Choose the spare and take him away in your crew. The other three will give you the island.",
  light:
    "Coal, I've got. Boiler, I've got. Shovel, name on the handle. I can't stoke her till they approve the heating form, but I'm allowed a pilot light. Every time I get a match near her, out it goes. I've tried it with my back to her. I've tried pretending I wasn't going to. Get that lit, and the island's yours. All I want is a fucking light.",
  notes:
    "I listen to everybody on this island and I write it all down. You think it'll be plots. It's weather and knees. Eleven years of weather and knees! There's a man on the corner who says 'mustn't grumble', and then he grumbles, and I have to write down both. Say something filthy, I'm begging you, and you can have the island.",
  funeral:
    "I need a funeral. There's an inspection on, and it says here that nobody came to my first one, and they think that's suspicious. I've got a box, and some onions for the crying. I want you for a witness, and you'll say a few words. You never met me, so keep it nice. Do that, and you can have the island. It was abolished years ago.",
  out: "That's never the draught. I've known that draught for thirty years, and draughts don't fucking giggle. There's something under that boiler.",
  gone: "It's gone! Did you see? It had a suitcase packed, all ready by the door, in case of the secret police. So that's what *it's* been lying there thinking about, all this time. Well, now I feel bad. Still, the pilot's lit. The island's yours.",
  heckle: "Louder! They can't hear you at the back, and I'm at the front, and I'm fucking dead!",
  offer:
    "You've got the look of somebody who's going to be asked for paperwork, by somebody with a big chair. I'll write you a resume. Sit down. What have you done? Not what you'll *say* you've done. I get enough of that from me.",
  writing:
    "And this is all *true?* All of it? You did that, and then you did *that?* And you don't want me to change the dates? I've never written a real one before. I feel fucking *dirty*.",
  hand: "There, that's your resume. It's got your name on it, and it's the right name. I checked it twice and I hated every minute. I'm a forger, I've a reputation. Don't tell anybody I did this.",
  first:
    "Please do not be alarmed. The document that defines shoes has been lost, and until it is found there are no shoes. I had it on Monday. There is now some doubt about Monday. It is in a folder marked SHOES. If you find it, I am at Nakhod. Kindly look at your feet.",
  conflict:
    "There are more files than there is building. Yesterday I opened a drawer, and there was a corridor in it. I went along it for some time. There was a desk, and a woman at it, and she asked me whether I had come about the heating. Nobody has any heating. The form for it is lost in there. You hold the other eight islands. Do something about the files, and you may have this one. You could put them in order, or you could bring me a document that says they are something else. Please help me.",
  order:
    "By order of the relevant authority, all files are reclassified as heating fuel, effective immediately, including this one.",
  papers: "Papers. Not those papers.",
  neither:
    "The form has two boxes, one for men and one for women. You are in neither. Therefore I have not stopped you. Good day.",
  blank:
    "Approved. What is it? Is it blank? Well, it's approved. Whatever you write on that has already been allowed. Don't tell me what you put. I'd only have to approve it.",
};
export const notices = {
  found:
    "Pulled up a folder in the net. It says SHOES, and it's bone dry. Take it to Fenya at Nakhod. My feet are fucking freezing.",
  bare: "Your shoes have vanished. So have everybody else's. A barefoot clerk comes towards you through the snow.",
  back: "There are shoes on every foot in Kopekiya. Mine are somebody else's, but I'm not saying a fucking word.",
  stamp: "Went to shake hands with Grisha, and he stamped us. APPROVED. It won't bloody wash off.",
  pilot:
    "The pilot light at Kotel is staying lit. The boiler's still stone cold, until somebody approves the heating.",
  osip: "Osip",
  spare: "Took an Osip aboard as crew. He says that we've got the wrong one.",
  papers: "It has to be in triplicate. Take the order to the Osips at Kopirka.",
  forge: "For a forged document, see Zoya at Nul. Officially, she's dead.",
  copies: "Three copies, and they all match. Take them to Grisha at Pechat.",
  file: (names: string[]) =>
    names.length
      ? `There are files missing from Blankograd. Fetch them from ${names.join(", ")}.`
      : "That's the last of the missing files. Take them to Blankograd.",
  resume: (name: string, claims: string[], losses: number) =>
    [name, "Islands claimed", claims.join(", ") || "None", "Ships lost", losses].join(" · "),
  approved: "APPROVED",
  inspector: "Inspector",
  explain: "Talk your way out",
  fine: (n: number) => `Fine of ${n} coin.`,
  dismissed: "Good day.",
  wrong: "That is a resume. It is not those papers either.",
  short: "Busy.",
  ice: "Ice, scraping along the hull. Steer clear of it.",
};

export const files = ["Nakhod", "Ochered", "Slukh"];
export const fileStep = (island: string, left: string[]): Step => ({
  where: { island },
  text: "This is one of Blankograd's missing files. Nobody here had the form for sending it back.",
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
  text: "That is the last of them. The lost heating form has turned up, and it is approved, for spring. File it with the rest, and Blankograd is yours.",
  choices: [
    {
      says: "File the papers",
      after:
        "Thank you. The boiler will be lit in spring. Until then, the department recommends a second coat.",
      as: "organized",
      log: "Every file's in its place, and the heating's approved for spring. It's still snowing, and everybody here is fucking freezing.",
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
    text: "You want to burn the files? All of them? Oh, lovely. It's only one order. It says they aren't files any more, they're fuel.",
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
    text: "An order, in triplicate? An order, in triplicate? An order, in triplicate? That's one each.",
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
        after: "Approved. Approved. Approved. That's all three. Why, what were they?",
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
export const coalPrice = `${RULES.coal} coal for ${RULES.price} coin. Take all you like, there's thirty years' worth.`;
const correction = "Correction to the boot order";
function speaker(name: string) {
  const person = hosts.find((host) => host.name === name);
  if (!person) throw Error(`Missing Kopekiya speaker: ${name}`);
  return { name, portrait: person.portrait, description: person.description };
}
const osip = (n: number): Answer => ({
  says: `Osip ${n}`,
  bar: checkBerth,
  after: "That's him. That's him. That's him. It fucking isn't, but I'll get my coat.",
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
          text: "That is the folder. May I have it back, please? Whoever finds it is to have the island. I have a form that says so.",
          choices: [
            {
              says: "Hand back SHOES",
              after:
                "Thank you. Kindly look at your feet again. I am going to put this somewhere very safe, and I am going to write down where.",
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
              log: "One right boot for every left. Take the correction to Grisha at Pechat.",
            },
          ],
        },
        {
          where: { island: "Pechat" },
          text: "What's this? Right boots, for Tolko? Don't tell me any more, I might start reading them.",
          choices: [
            {
              says: "Approve the correction",
              take: [correction],
              after: "Approved. Next. Tell him he can have both feet now.",
            },
          ],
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
          choices: [
            {
              says: "Cancel the arrest",
              after: "Approved. Am I let go, then? And it's your island? Next.",
            },
          ],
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
          text: "Lyuda has gone round the corner. One man says he only wants to ask a question. Another says he's your cousin. They're both pushing in.",
          choices: [
            {
              says: "Back of the queue",
              after:
                "Ten minutes! There's more queue round there. It was lovely. Did we move? No? Good. The island's yours, then, but this bit's mine.",
              log: "Held Lyuda's place for ten minutes and sent two men to the back. One of them cried.",
            },
          ],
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
          text: "Try another match, if you like. Call the stoker, but that's me. What it wants is a good fright.",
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
    scene: "Odarka comes down to the harbour to find you, with her arms full of files.",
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
      does: "Patrols wave you through, and treaties come more easily. You're also boring now, so strangers lose interest. The Unmoored don't file, so they don't care.",
    },
    forged: {
      name: "Firebrand",
      does: "Hands join more cheaply, because you keep people warm. Officials trust you less. Patrols hesitate to start on you.",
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
