import type { SeaClaims, Step } from "./claiming";
import { DEEP } from "./deep";
import { spoken } from "./dialogue";
import { UR_GAMESH } from "./ur-gamesh";
import { ASKS } from "./ur-people";

const PRIEST = {
  name: "Temple priest",
  portrait: "contacts/priest.jpg",
  description: "A priest in a blue fringed robe holding a brazier",
};
const PIRRIG = {
  name: "Pirrig",
  portrait: "contacts/pirrig.jpg",
  description: "Pirrig shouting through cupped hands",
};

export const FIRE_LOG =
  "Kicked the brazier over. By the time we got down the steps the whole bloody temple was alight.";
const fire = {
  unseen: true,
  who: { name: DEEP.crew, portrait: "", description: DEEP.crew },
  after: FIRE_LOG,
  log: FIRE_LOG,
  picture: {
    path: "contacts/temple-fire.jpg",
    description: "The temple burns behind the crew on the steps.",
  },
};

export const LANDING: Record<"welcome" | "altar", Step> = {
  welcome: {
    speaker: PRIEST,
    scene: "Two priests take an elbow apiece. Up the temple steps you go.",
    text: "Welcome, traveller. You have been chosen from everybody on the beach. You were the only one on the beach.",
    more: "For the sacrifice. If you would be so good as to step over the brazier.",
    choices: [{ ...fire, says: "Kick over a brazier" }, { says: "Accept your fate" }],
  },
  altar: {
    speaker: PRIEST,
    scene: "They carry you up onto the altar. Your heel touches the rim of the brazier.",
    text: "Kindly lie down. Not there, that is where the last one was.",
    choices: [{ ...fire, says: "Burn the fucker to the ground!" }],
  },
};

export const RITES: Record<"offer" | "victims", Step> = {
  offer: {
    speaker: PRIEST,
    text: "You hold eight islands. The gods, should they be listening, would like you to have the ninth. There remains the matter of the sacrifices. Shall they go on?",
    more: "Travellers have stopped coming. We have been taking one another's people. The Gatherers have had to put to sea.",
    choices: [
      { says: "Keep the sacrifices" },
      {
        ...fire,
        says: "Burn every temple",
        picture: {
          path: "outcomes/ur-gamesh/open-doors.jpg",
          description: "People stream through the open temple doors as the roof burns.",
        },
        as: "burned",
        after: [
          spoken(
            PRIEST.name,
            "The doors are open. Would you please stand to one side? There are rather a lot of people coming out.",
          ),
          FIRE_LOG,
        ].join("\n"),
      },
    ],
  },
  victims: {
    speaker: PRIEST,
    text: "Whom shall we take from now on?",
    choices: [
      {
        says: "Travellers",
        picture: {
          path: "outcomes/ur-gamesh/travellers.jpg",
          description: "Two priests stand in the surf to welcome travellers to an empty beach.",
        },
        as: "kept",
        after: "Very good. We shall put the welcome party back on the beach.",
      },
      {
        says: "My prisoners from fights",
        picture: {
          path: "outcomes/ur-gamesh/prisoners.jpg",
          description:
            "Two priests escort the grubby prisoners along the quay, one priest holding his nose.",
        },
        as: "kept",
        after: "We shall collect them after each engagement. There is no need to wash them.",
      },
    ],
  },
};
export const SEA_PERKS = {
  burned: {
    name: "Iconoclast",
    does: "The Unmoored trust you more. The Bureau of Levels and the Attendants trust you less.",
    view: { unmoored: 15, bureau: -10, attendants: -10, salvage: 0 },
  },
  kept: {
    name: "Devout",
    does: "The Bureau of Levels and the Attendants trust you more. The Unmoored trust you less.",
    view: { unmoored: -15, bureau: 10, attendants: 10, salvage: 0 },
  },
};
const passage = {
  shoutDays: 0.1,
  aboard: [
    "Pirrig, from inside a barrel. “ARE WE PAST THE GATHERERS?”",
    "“I CAN STILL SEE ABNA!” Abna can still hear you.",
    "“I'M BEING QUIET!” We've put the lid back on.",
  ],
  away: "Clear of Ur-Gamesh. Pirrig said thank you. Had to lean in and ask twice.",
};
export const VOICES = {
  missingDays: 3,
  travellers: [
    "A woman at the quay wanted to know if we'd seen her husband. He'd gone ashore in Ur-Gamesh to buy a comb.",
    "Letter from Ur-Gamesh. Somebody's come to collect a traveller's trunk. They'd rather have the traveller.",
  ],
  prisoners: [
    "The priests sent back a prisoner's boots. Our cook knew the feet.",
    "A woman asked what we'd done with the men we took in the last fight. Gave her the address of the temple.",
  ],
};
export const COURTESY: Record<string, string> = {
  Qarit: "Heard about the fire. Would you mind standing on the bit that isn't reeds?",
  Erubat: "After that business with the brazier, we've put yours in a bucket of sand. No offence.",
  Dubbar:
    "In view of the fire, we would be grateful if you would leave the firing of the tablets to us.",
};
export const SHOPPING = ["pickles", "a comb", "a lamp", "something to read"];
function errand(island: string, item: string, text: string): Step {
  return { where: { island }, text, choices: [{ says: `Take ${item}`, give: [item], next: 1 }] };
}
const dakku = [
  "I used to run with the deer. Then they sent a lady up the mountain with some soap, and it was a very nice week, and I came down in trousers. The deer won't look at me. I threw them in the sea. A fisherman brought them back, washed. I threw them down a hole. A child brought them back, fucking ironed.",
  "Get them out past the shallows. Deep water. Please.",
] as const;
const logbook = {
  name: "Ship's log",
  portrait: "contacts/trousers.jpg",
  description: "Dakku's trousers drying on a line over the sea",
};
const lost: Step = {
  speaker: logbook,
  where: "deep",
  text: "Deep water. There's nobody out here to do the washing.",
  choices: [
    {
      says: "Put the trousers over the side",
      log: "Put Dakku's trousers over the side. They struck out turnwise, at a very fair breaststroke.",
    },
  ],
};
function returned(after: string, next: number): Step {
  return {
    speaker: logbook,
    where: { sea: UR_GAMESH },
    elsewhere: [lost],
    text: "Still in the shallows of Ur-Gamesh. Try here, or sail out into the deep water between seas.",
    choices: [{ says: "Put the trousers over the side", after, next }],
  };
}
export const STORY: SeaClaims = {
  sea: UR_GAMESH,
  conflict: {
    island: "Gamesh",
    scene: "King Shumeb sends for you. He stands up and turns slowly round.",
    text: "Two-thirds of me is god. It's on the money. The insurers have been, and they'll only cover the third that isn't, and they want to know which it is. I've asked everybody here. They all look at the fucking ceiling. You've burned a temple down, you're not shy. You've got eyes. Pick.",
    choices: [
      { says: "The legs", after: "I fucking knew it." },
      { says: "The middle", after: "That's my favourite third." },
      { says: "The head", after: "Get out. No, come back, the priests want a word." },
    ],
  },
  problems: [
    {
      island: "Tell Ushmu",
      steps: [
        {
          scene:
            "Hadda hauls the bucket up through nine cities. In the bottom, in a very small hand, is a shopping list.",
          text: ASKS.Hadda[0],
          turns: ASKS.Hadda,
          choices: [
            {
              says: "Take the list",
              next: 1,
              after:
                "Amat pickles everything. Temmet cuts combs out of horn. Ennan for a lamp. Ilshu for the reading. Nothing sad, I think.",
            },
          ],
        },
        {
          text: "Shikkar for pickles, Qarit for a comb, Erubat for a lamp and Dubbar for something to read. Got the lot?",
          choices: [
            {
              says: "Send the shopping down the well",
              take: SHOPPING,
              after: "Empty. Polished. You can see my face in it. Christ, I look like my mother.",
            },
          ],
          elsewhere: [
            errand(
              "Shikkar",
              "pickles",
              "For the well? Well, I'm flattered. Those are onions, and those are eggs, and I don't know what those are, but they were my aunt's. Tell Hadda I want the jar. I don't care how far down it is.",
            ),
            errand(
              "Qarit",
              "a comb",
              "I've never done one for a god. Wide teeth at one end, fine at the other, and I've taken the corners off, in case it's got a tender head. Can't say fairer, not knowing what it's got for hair.",
            ),
            errand(
              "Erubat",
              "a lamp",
              "Best lamp in the shop. It hardly leaks at all, upside down. Fill it when it gets down there. It'll be bloody empty by then if you fill it here. And if there's any complaint, tell it there's room on the wall.",
            ),
            errand(
              "Dubbar",
              "something to read",
              "I was up most of the night choosing. One doesn't know what it likes. This is the first volume of a murder trial. There is a goat in it. If they want the verdict, send up a bigger bucket.",
            ),
          ],
        },
      ],
    },
    {
      island: "Qarit",
      steps: [
        {
          scene:
            "A heron stands on one leg on the last plank of Temmet's unfinished boat. Somebody whispers, “Lal-Lal.”",
          text: ASKS.Temmet[0],
          turns: ASKS.Temmet,
          choices: [
            {
              says: "Tempt it off with a fish",
              after: "There. Fish in the bird, bird on the bank. Quick, give us that hammer.",
            },
            {
              says: "Finish the boat around it",
              after:
                "Mind that hole when you get in. That's for the other leg, if it ever puts it down.",
            },
          ],
        },
      ],
    },
    {
      island: "Zamug",
      steps: [
        {
          scene: "A bubble breaks the skin of the bitumen. Kubbat inclines an ear.",
          text: "It says you owe it forty coins. I did say, they've only just tied up, they can't owe anybody yet. It said that's what they all say. I only translate. It says it's been very patient.",
          choices: [
            { says: "Blow bubbles through a reed", next: 1 },
            {
              says: "Pay the lake",
              costs: { coin: 40 },
              after:
                "I'll see it gets the money. Don't wait for the splash. It takes a coin about a week to sink in this, and it likes to watch them go. You can go.",
            },
          ],
        },
        {
          text: "It's quite easy. One little bubble for a question, and two for an insult. Three is for a death in the family, so watch your breathing. Take your thumb off the end.",
          choices: [
            { says: "Ask what the debt is for", next: 2 },
            {
              says: "Blow one long raspberry",
              next: 1,
              after: "You've asked it to marry you. I'm going to pretend I didn't hear that.",
            },
          ],
        },
        {
          text: "Interest, it says. On the reed.",
          choices: [
            {
              says: "Blow two bubbles",
              after:
                "It says you've got a filthy mouth. It says nobody's talked to it like that since the last translator, and it misses him. We'll call it even.",
            },
            { says: "Ask again", next: 1 },
          ],
        },
      ],
    },
    {
      island: "Shikkar",
      steps: [
        {
          scene:
            "They're drowning a man in beer. He's drinking it. The tide in the vat has gone out a good six inches.",
          text: "It's ever so peaceful, usually. They go under with a smile. This one went under, and he came up again, and he said it wanted more hops. He's been in there since Thursday. And now he's asked for salted nuts.",
          choices: [
            { says: "Send the crew in to help him drink", next: 1 },
            { says: "Fish him out", next: 2 },
          ],
        },
        {
          text: "Your lot are up to their ankles now, and one of them's crying about a dog. He's down on all fours. He's doing the corners. God, he's competitive.",
          choices: [
            {
              says: "Pass round cups for the last of it",
              picture: {
                path: "outcomes/ur-gamesh/shoe.jpg",
                description:
                  "Amat and the crew find a single worn shoe at the bottom of the dry vat.",
              },
              after:
                "Dry as a bone. I've never seen the bottom of it before. There's a shoe. He's shaken everybody's hand, and he wants to know what time we open.",
            },
            {
              says: "Pass the nuts",
              next: 1,
              after: "Oh, well done. Now they all want another drink.",
            },
          ],
        },
        {
          text: "He's got both arms round the tap. You'll have to give him something else to hold.",
          choices: [
            {
              says: "Offer him a pint and haul him up",
              picture: {
                path: "outcomes/ur-gamesh/pint.jpg",
                description:
                  "Amat looks away as the man on the steps wrings his shirt into his pint.",
              },
              after:
                "Got him. He's sitting on the steps with his pint, wringing his shirt out into it. He says he's never been made so welcome. I didn't know where to fucking look.",
            },
            { says: "Send in the crew instead", next: 1 },
          ],
        },
      ],
    },
    {
      island: "Dubbar",
      steps: [
        {
          scene: "Ilshu turns half a broken tablet round. It fits this way too.",
          text: "Somebody dropped it. I have a receipt to say that it wasn't me. The pieces go together two ways, and we have been singing one of them on feast days for nine generations. It is either the name of our god or it needs more leeks. You aren't from here. You had better say.",
          choices: [
            {
              says: "File it as a name",
              after: "Under Names. A copy to the kitchen, as a courtesy.",
            },
            {
              says: "File it as a soup recipe",
              after: "Under Soups. I shall inform the choir of the change.",
            },
          ],
        },
      ],
    },
    {
      island: "Erubat",
      steps: [
        {
          scene:
            "One complaint runs the length of the wall. It continues round the corner in smaller letters.",
          text: "Cranks, mostly, that wall. Not that one. That one's from my mother. I sold her a pan in the spring, family price, and it had a bit of a hole in it. She's in the back. She's been in the back since the spring. She wants her fucking money back.",
          choices: [
            {
              says: "Refund her",
              costs: { coin: 30 },
              after:
                "She's counted it twice and kissed you. I've had one of those in thirty years. The counting, I mean.",
            },
            { says: "Tell Ennan to apologise", next: 1 },
          ],
        },
        {
          text: "In front of everybody? Can't I just put my hand in the furnace?",
          choices: [
            {
              says: "Wait for him to say it",
              after:
                "Mum. I'm sorry I sold you a pan with a hole in it. I knew about the hole. I sold it to you because I knew you'd say it was lovely. Oh, fuck me. She's crying. I'm crying.",
            },
          ],
        },
      ],
    },
    {
      island: "Hursan",
      steps: [
        {
          text: dakku[0],
          turns: dakku,
          choices: [{ says: "Take the trousers to sea", next: 1 }],
        },
        returned(
          "A fisherman rows alongside. He's washed them. He'd have dried them too but he didn't want to miss us.",
          2,
        ),
        returned(
          "A laundry boat brings them back clean, folded and warm. There's a little bag of cedar shavings in the crotch.",
          3,
        ),
        returned(
          "Back they come on a silver tray, freshly laundered. Two men in white gloves wait for us to try the fucking things on.",
          3,
        ),
      ],
    },
    {
      island: "Abna",
      steps: [
        {
          scene: "The swept floor lifts an inch. Somebody underneath takes a very deep breath.",
          text: ASKS["Sister Belet"][0],
          turns: ASKS["Sister Belet"],
          choices: [
            {
              says: "Take Pirrig aboard and sail out past the Gatherers",
              picture: {
                path: "outcomes/ur-gamesh/barrel.jpg",
                description:
                  "Pirrig shouts from a barrel on deck while Sister Belet tries to hush him from the beach.",
              },
              next: 1,
              who: PIRRIG,
              after: "I'M ESCAPING! I'M FUCKING ESCAPING! Sorry. Is this your boat?",
            },
          ],
        },
        passage,
      ],
    },
  ],
};
