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
    scene: "Two priests take you by the elbows and walk you up the temple steps.",
    text: "Welcome, traveller. You have been chosen from everybody on the beach. You were the only one on the beach.",
    more: "You are going to be sacrificed to our god. It is a great honour, and it does not take long. Do step carefully round the brazier. It is full of hot coals, and it tips over very easily.",
    choices: [{ ...fire, says: "Kick over a brazier" }, { says: "Accept your fate" }],
  },
  altar: {
    speaker: PRIEST,
    scene:
      "They carry you up to the altar and put you down next to the brazier. It's still burning. Your heel is touching the rim.",
    text: "Kindly lie down. Not on that side, please. We have not finished cleaning up after the last one.",
    choices: [{ ...fire, says: "Burn the fucker to the ground!" }],
  },
};

export const RITES: Record<"offer" | "victims", Step> = {
  offer: {
    speaker: PRIEST,
    text: "You hold eight of our nine islands. We should like you to have the ninth, and the whole sea with it. That leaves the sacrifices. Every temple here gives people to the gods, and has done for nine hundred years. It is your sea now. Shall we go on?",
    more: "I should explain that travellers have stopped coming here. We have had to take our own people instead, and send out the Gatherers to catch passing ships. We do not know that the gods are listening. They have never asked us to stop.",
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
            "Very well. The doors are open. Would you please stand to one side? There are rather a lot of people waiting to come out.",
          ),
          FIRE_LOG,
        ].join("\n"),
      },
    ],
  },
  victims: {
    speaker: PRIEST,
    text: "Thank you. Then we need only settle who is to be sacrificed. We would prefer to stop using our own people. Whom shall we take from now on?",
    choices: [
      {
        says: "Travellers",
        picture: {
          path: "outcomes/ur-gamesh/travellers.jpg",
          description: "Two priests stand in the surf to welcome travellers to an empty beach.",
        },
        as: "kept",
        after: "Very good. We shall put the welcome party back on the beach, to meet them.",
      },
      {
        says: "My prisoners from fights",
        picture: {
          path: "outcomes/ur-gamesh/prisoners.jpg",
          description:
            "Two priests escort the grubby prisoners along the quay, one priest holding his nose.",
        },
        as: "kept",
        after: "We shall collect them from you after each fight. There is no need to wash them.",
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
  away: "Clear of Ur-Gamesh, and the Gatherers didn't get him. Pirrig said thank you, and he whispered it. We didn't know he could.",
};
export const VOICES = {
  missingDays: 3,
  travellers: [
    "A woman at the quay wanted to know if we'd seen her husband. He'd gone ashore in Ur-Gamesh to buy a comb.",
    "Letter from Ur-Gamesh. Somebody's come to collect a traveller's trunk. They'd rather have the traveller.",
  ],
  prisoners: [
    "The priests sent back a pair of boots from one of our prisoners. The cook knew whose they were. He'd been giving the man seconds.",
    "A woman asked what we'd done with the men we took in the last fight. Gave her the address of the temple.",
  ],
};
export const COURTESY: Record<string, string> = {
  Qarit:
    "I heard you burned a temple down. This whole island's made of reeds. Would you mind standing on a wet bit?",
  Erubat:
    "I heard what you did to that temple. I've put our braziers out, just while you're here. No offence.",
  Dubbar:
    "I have read the report on the fire. Clay does not burn, but I do. Kindly stay away from the lamps.",
};
export const SHOPPING = ["pickles", "a comb", "a lamp", "something to read"];
function errand(island: string, item: string, text: string): Step {
  return { where: { island }, text, choices: [{ says: `Take ${item}`, give: [item], next: 1 }] };
}
const dakku = [
  "I used to run with the deer. Then they sent a lady up the mountain with some soap, and it was a nice week, and I came down in trousers. The deer won't look at me. I threw the trousers in the sea. A fisherman brought them back, washed. I threw them down a hole. A child brought them back, fucking ironed.",
  "So I want you to lose them for me. Take them right out of this sea, where nobody's kind enough to bring them back, and you can have the mountain. Deep water. Please.",
] as const;
const logbook = {
  name: "Ship's log",
  portrait: "contacts/trousers.jpg",
  description: "Dakku's trousers drying on a line over the sea",
};
const lost: Step = {
  speaker: logbook,
  where: "deep",
  text: "Deep water, well away from Ur-Gamesh. There's nobody out here to wash Dakku's trousers and bring them back.",
  choices: [
    {
      says: "Put the trousers over the side",
      log: "Put Dakku's trousers over the side. They didn't sink. They swam off turnwise, doing a very fair breaststroke. We won't be mentioning it to Dakku.",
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
    text: "I'm two-thirds god. It says so on the money. Now I'm trying to get insured, and they'll only cover the third of me that's human, and they want to know which third it is. Nobody here will tell me. They all look at the fucking ceiling. You burned a temple down, so you're not shy. Have a good look. Which third?",
    choices: [
      {
        says: "The legs",
        after:
          "The legs. I fucking knew it. Gods don't have knees like these. Right, the priests want a word with you.",
      },
      {
        says: "The middle",
        after:
          "The middle? That's my favourite third. That's where the lunch goes. Well, the priests want a word with you.",
      },
      {
        says: "The head",
        after: "The head? Get out. No, come back. The priests want a word with you.",
      },
    ],
  },
  problems: [
    {
      island: "Tell Ushmu",
      steps: [
        {
          scene:
            "Nine cities have been built here, each on top of the last, and the well goes down through all of them. Hadda hauls up the bucket. There's a shopping list in the bottom, in very small handwriting.",
          text: ASKS.Hadda[0],
          turns: ASKS.Hadda,
          choices: [
            {
              says: "Take the list",
              next: 1,
              after:
                "Amat at Shikkar pickles everything. Temmet at Qarit cuts combs out of horn. Ennan at Erubat does lamps, and Ilshu at Dubbar has a whole library. Nothing sad, I think. It's on its own down there.",
            },
          ],
        },
        {
          text: "Have you got it all? That's pickles from Shikkar, a comb from Qarit, a lamp from Erubat and something to read from Dubbar.",
          choices: [
            {
              says: "Send the shopping down the well",
              take: SHOPPING,
              after:
                "Here's the bucket back. It's empty, and it's been polished. I can see my face in it. Christ, I look like my mother. Well, whoever's down there is happy, so the island's yours.",
            },
          ],
          elsewhere: [
            errand(
              "Shikkar",
              "pickles",
              "Pickles, for the god down the well? I'm flattered. Those are onions, and those are eggs, and I don't know what those are, but they were my aunt's. Tell Hadda I want the jar back. I don't care how far down it is.",
            ),
            errand(
              "Qarit",
              "a comb",
              "A comb for a god? I've never made one of those. I've done wide teeth at one end and fine at the other, because nobody knows what sort of hair it's got. And I've taken the corners off, in case it's got a tender head.",
            ),
            errand(
              "Erubat",
              "a lamp",
              "A lamp, for the thing down the well? This is the best one in the shop. It hardly leaks at all, upside down. Don't put the oil in until it's at the bottom, or it'll be bloody empty when it gets there. And if the god wants to complain, there's room on my wall.",
            ),
            errand(
              "Dubbar",
              "something to read",
              "Something to read, for whoever is down the well? I have given it a good deal of thought. This is the first volume of a murder trial. There is a goat in it. The verdict is in volume two. If they want to know who did it, they will have to send up a bigger bucket.",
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
            "A heron is standing on one leg on Temmet's unfinished boat. Everybody in the yard is whispering.",
          text: ASKS.Temmet[0],
          turns: ASKS.Temmet,
          choices: [
            {
              says: "Tempt it off with a fish",
              after:
                "He's gone for it! There. The fish is in the bird, and the bird's on the bank. Quick, give me that hammer before he wants another one. And take the island. You've earned it.",
            },
            {
              says: "Finish the boat around it",
              after:
                "There, she's finished, and he never moved. Mind that hole in the deck when you get in. That's for his other leg, if he ever puts it down. The island's yours. He didn't say no.",
            },
          ],
        },
      ],
    },
    {
      island: "Zamug",
      steps: [
        {
          scene:
            "The whole lake is black tar. A bubble comes up and pops. Kubbat listens to it, and nods.",
          text: "I translate for the lake. It talks in bubbles. It says that you owe it forty coins. I did tell it that you've only just tied up, and you can't owe anybody yet. It said that's what they all say. Settle up with it and you can have the island. Or you can argue with it yourself. I've got a spare reed.",
          choices: [
            { says: "Blow bubbles through a reed", next: 1 },
            {
              says: "Pay the lake",
              costs: { coin: 40 },
              after:
                "I'll throw the money in for you. Don't wait for the splash. It takes a coin about a week to sink in tar, and the lake likes to watch them go. It says that you're all square now, and the island's yours.",
            },
          ],
        },
        {
          text: "It's quite easy. You put the reed in the tar and blow. One bubble is a question, two is an insult, and three means that there's been a death in the family, so watch your breathing. Go on. It's listening.",
          choices: [
            { says: "Ask what the debt is for", next: 2 },
            {
              says: "Blow one long raspberry",
              next: 1,
              after:
                "You've just asked it to marry you. I'm going to pretend that I didn't hear that. Try again.",
            },
          ],
        },
        {
          text: "It says the forty coins are for borrowing the reed. I did point out that it asked you for the money before you had the reed. It says that's the interest. Two bubbles is an insult, if you were wondering.",
          choices: [
            {
              says: "Blow two bubbles",
              after:
                "It says that you've got a filthy mouth. Nobody's talked to it like that since the last translator, and it misses him. So it's letting you off the forty coins, and you can have the island.",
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
            "There's a man in the big vat of beer. He's supposed to be drowning. He's drinking it instead, and it's gone down a good six inches.",
          text: "He's our sacrifice. We drown them in beer, for Gug the Thirsty, and it's ever so peaceful, usually. This one went under on Thursday, and then he came up again and said it wanted more hops. He's been drinking it ever since. Now he's asked for salted nuts. Get him out of my vat and you can have the island.",
          choices: [
            { says: "Send the crew in to help him drink", next: 1 },
            { says: "Fish him out", next: 2 },
          ],
        },
        {
          text: "Your whole crew's in there with him now, and it's only up to their ankles. One of them's crying about a dog. And him, he's down on all fours, licking out the corners. God, he's competitive.",
          choices: [
            {
              says: "Pass round cups for the last of it",
              picture: {
                path: "outcomes/ur-gamesh/shoe.jpg",
                description:
                  "Amat and the crew find a single worn shoe at the bottom of the dry vat.",
              },
              after:
                "Dry as a bone. I've never seen the bottom of it before. There's a shoe. He's climbed out, and he's shaken everybody's hand, and he wants to know what time we open. Well, I can't drown him in that, can I? The island's yours.",
            },
            {
              says: "Pass the nuts",
              next: 1,
              after:
                "Oh, well done. Salted nuts. Now they're all thirsty again, and they want me to fill it back up.",
            },
          ],
        },
        {
          text: "He won't come out. He's got both arms round the tap. You'll have to give him something else to hold.",
          choices: [
            {
              says: "Offer him a pint and haul him up",
              picture: {
                path: "outcomes/ur-gamesh/pint.jpg",
                description:
                  "Amat looks away as the man on the steps wrings his shirt into his pint.",
              },
              after:
                "Got him! He's sitting on the steps with his pint, wringing his shirt out into it. He says that he's never been made so welcome. I was trying to drown him. I didn't know where to fucking look. Go on, take the island.",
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
          scene:
            "Ilshu has a clay tablet in two halves. Ilshu fits them together, turns one of them round, and fits them together again.",
          text: "This tablet has our god's name on it. Somebody dropped it. I have a receipt to say that it wasn't me. The halves fit both ways. One way it is a name. The other way it is a recipe for leek soup. We have sung one of them on feast days for nine generations. Tell me which, and the island is yours.",
          choices: [
            {
              says: "File it as a name",
              after:
                "I have put it under Names. I shall send a copy to the kitchen, in case they had plans for it. The island is yours.",
            },
            {
              says: "File it as a soup recipe",
              after:
                "I have put it under Soups. I shall inform the choir of the change. They have a concert on Friday. The island is yours.",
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
            "Ennan's customers write their complaints on the shop wall. One of them runs the whole length of it, and carries on round the corner in smaller letters.",
          text: "They're cranks, mostly. Not the long one, though. The long one's from my mum. I sold her a pan in the spring, family price, and it had a bit of a hole in it. She's been sitting in the back of my shop ever since. She wants her fucking money back. Get her to go home and the island's yours.",
          choices: [
            {
              says: "Refund her",
              costs: { coin: 30 },
              after:
                "She's counted it twice, and she's given you a kiss. I haven't had a kiss off her in thirty years. I've had the pan. Right, she's going home. The island's yours.",
            },
            { says: "Tell Ennan to apologise", next: 1 },
          ],
        },
        {
          text: "Say sorry? In front of everybody? Can't I just put my hand in the furnace?",
          choices: [
            {
              says: "Wait for him to say it",
              after:
                "Mum. I'm sorry I sold you a pan with a hole in it. I knew about the hole. I sold it to you because I knew you'd say it was lovely. Oh, fuck me. She's crying. I'm crying. Just take the island.",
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
          "A fisherman rows up with the trousers. He's washed them. He'd have dried them too, but he didn't want to miss us.",
          2,
        ),
        returned(
          "A laundry boat brings the trousers back clean, folded and warm. There's a little bag of cedar shavings in the crotch.",
          3,
        ),
        returned(
          "The trousers come back on a silver tray, freshly laundered. Two men in white gloves wait for us to try the fucking things on.",
          3,
        ),
      ],
    },
    {
      island: "Abna",
      steps: [
        {
          scene:
            "One of the floorboards lifts an inch. Somebody underneath takes a very deep breath.",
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
