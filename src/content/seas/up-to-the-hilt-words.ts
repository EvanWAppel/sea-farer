import { SEA_LEVELS } from "../levels";
import { TICKS_PER_SECOND } from "../tuning";

export const words = {
  oribe: {
    war: "The ninth. They've put up *notices*. I've known every one of those boys since he was too short to see over the counter, and they're going to walk on to that beach, all of them, and then what? What happens when somebody says go? I lie there at night and I count them. I get to about nine hundred, and then I get up and polish.",
    knows:
      "I know what everybody paid for his umbrella. That's all I know. Don't ask me again, love, I'm a terrible liar, and I've had fifty years off.",
    racks:
      "There. That's all of them. That's both armies. Every one of them came in by the back with his collar up, and every one of them said to me, 'Mrs. Oribe, I'm the only man who has ever sunk so low.' And I said, 'I expect so, dear,' and I gave him a ticket. What was I going to say? 'You're number four hundred and *twelve?*'",
    reasons:
      "Read them. Go on, I don't do names. Roofs. Medicine. That one's a hat. Two hundred years, and I'll tell you what nobody ever pawned a sword for, and that's anything he ought to be ashamed of. And they can't fucking *look* at each other.",
    peace:
      "My great-great-grandmother wrote those. Same afternoon. She said that they stood there, one at each end of the counter, with the swords behind their backs. She said that it went on so long that the tea got cold, and she made some more, and one of them laughed. That's it. That's your great peace. There's a statue of it somewhere with a *dove*.",
    key: "I've never said a name. My mother never said a name. You'd better do it, then, because I can't. No, take it. I'm not angry. I just don't want to see it go in the lock.",
    battle:
      "So they all go home, and not one of them knows. And I go on saying 'I expect so, dear.' Well. It's what I'm for. Nobody *died*. You'll come and see me, won't you? You've no idea how nice it is to just say it out loud.",
    sale: "That's a good one, he looked after it. Don't wave it about in here. Other way up, love. And if anybody asks you to show it to him, you say no, and you look offended. It's worked so far.",
  },
  isobe: {
    melon:
      "One. He stepped on my shadow. Two. He... well, he sent a melon when my mother died. He carried it himself. It was a *very* heavy melon. That isn't a grievance. Put down that it was overripe. No, it wasn't, though. It was a lovely melon. Cross that out.",
    grievance:
      "He has never once asked me whether I'm all right. Forty years we've been neighbours. I stand on that wall every evening, and he stands on his, and we both look *furious*. Write that down. No, don't make it longer. That'll do for all eleven.",
    sword:
      "I shall tell you something, and then you'll leave, and we won't meet each other's eyes again. There was a storm. They had no roofs, and there were children in the granary. So I sold... It is bamboo. There. It's a *stick*. I've a thousand men out there who'd die for me with good steel in their hands, and they're following a man with a fucking garden cane.",
  },
  hatano: {
    apology:
      "I was looking at the blossom. I took a step back to see it better. I heard him breathe in. I ought to have gone down on my knees that minute, and I gave him a nod, like a man buying fish. He thinks that I did it on *purpose*. I can't tell you why I didn't bow. I can tell you that it's the worst thing I've ever done, and I did it with my neck.",
    sword:
      "If I lean past here it slides out. I've tried it with string. My daughter had a fever, and the doctor wanted paying, and I thought, I'll get it back by spring. She's thirty now. She's upstairs. You'll have heard her. I look at her and I think that it was the best bargain anybody ever made, and I've been sick about it every day for twenty-six years.",
    bow: "Is it holding? Am I down? I can see my own *feet*! I haven't been down here since I was a boy! Leave me a minute. It's very peaceful. Nobody tells you that.",
    caterer:
      "I went to tell him, and there was a man nailing up a notice. The ninth. It's been announced. There's a *caterer*. You can't apologise to somebody once there's a caterer.",
  },
  tome: {
    stopping:
      "Two thousand, two hundred and fifteen. My mother used to say that you've not made a flute until somebody's played it. So I've made a lot of sticks. I go out on the step in the evening, when the wind's from the castles, and I think, one of them'll be having a go. There's so *many* of them. They can't all be shy.",
    guard:
      "Halt! Good. Thank you. People usually do, and then I don't know what comes next. I'm guarding. It's very dangerous here. There was a goose.",
    sword:
      "You can't tell anyone. My father said that I'd have his sword when I was seventeen, and on my birthday he gave me the scabbard, and it was so *light*, and he wouldn't look at me. I said thank you. I said that it was perfect. I got this one off her. I told her I was musical.",
    tune: "That's 'The Carter's Daughter'. That's supposed to be 'The Carter's Daughter'. He's holding it upside down, and he's spitting. Oh, listen to that. Oh, that's *shit*. Don't tell him to stop. Jiro! From the beginning!",
    draw: "Did you hear it? Early on, from over the water? All of them. All at *once*. They've been practising, the sly buggers, they've been getting it ready. Nobody tell me what it was. I know what it was.",
  },
  note: "You have been told the same thing three times. Please come by the back door.",
  racks:
    "There are 2,214 swords in racks, and she polishes every one of them herself, a rack a day. Each has a ticket. The ticket doesn't have a name on it, because she doesn't do names. It has the reason.",
  tickets:
    "88 · A roof. 412 · Daughter. Fever. (Got better.) 413 · Wanted to buy his wife a hat. Stood outside for two hours first. 1,077 · The horse was old and he couldn't. He just couldn't. 1,906 · Says he's a king. Soaking wet. Didn't ask for much. 2,214 · Says it's for a friend. They all say it's for a friend.",
  tired:
    "Tickets 1 and 2 are dated on the same afternoon, two hundred years ago. One has Lord Isobe's crane on it, and the other Lord Hatano's wave. The reason on both is the same: Tired.",
  afterwards: {
    doors: [
      "Everybody bows all the way down. They had forgotten how, and there are some bad backs. Nobody can look at anybody else yet.",
      "The warriors know that they were never the only one, and that everybody knows about the hat. The lords play a board game on Tuesdays, badly, without talking.",
      "Mrs. Oribe has lost her trade. She kept that secret for fifty years, and her mother before her, and it was good work.",
    ],
    battle: [
      "The ninth is a holiday. Old men tell children how close it was.",
      "The warriors stand in the rain, looking dangerous. Each one thinks that he got away with it. The lords write each other stiff letters, and look forward to them.",
      "Mrs. Oribe has her trade, and the whole weight of it, and nobody to tell except the player.",
    ],
  },
  beach:
    "Both armies are on the beach at Redeemable, in the rain, in the early morning. It is the ninth.",
  doors:
    "The doors go back. Nobody says anything for a long time. Then somebody finds his own ticket, and reads it, and then reads the one beside it.",
  draw: "Everybody draws. Two armies, two thousand arms in the air, in the rain, and every sword on that beach is bamboo. The wind gets into them, and they all whistle, one low note each, and it's very nearly a chord.",
  shut: "Nobody has seen. Every man there has his eyes screwed shut, because he couldn't bear to watch everybody find out about him. After a while they all put them away again, by feel. Lord Isobe says, in a high voice, that he thinks they've made their point.",
  listen: "Across the water, Tome has put down her knife to listen.",
  end: "It takes nine hours. One man catches a cold. Bernard sells out of onions by four o'clock, and says that it was the best battle he has ever been to.",
  letter:
    "Is it true that they stand in the rain all day with their hands on their swords, looking cross? Lewis tried it with the bread knife. He did an hour and twenty minutes, and then he said that it was the loneliest he had ever been in a kitchen. What are they all so angry about?",
  ferry:
    "It was due at dawn on the ninth, and got there at dawn on the ninth, and there was nobody he could tell.",
} as const;
export const locals = [
  {
    island: "Redeemable",
    former: "The Hollow Hand",
    name: "Mrs. Oribe",
    description: "Mrs. Oribe smiles over the tea tray. The storeroom doors behind her are shut.",
    scene: "A small shop with a very large storeroom, and a back door with a worn step",
    portrait: "contacts/up-to-the-hilt/oribe.jpg",
    greeting: "Mind the step. It's two hundred years of men trying to be quiet. Tea?",
  },
  {
    island: "Offence",
    former: "The Awake Window",
    name: "Lord Isobe",
    description: "Lord Isobe in a tall black hat. Red banners fly over his men in the rain.",
    scene: "A castle with every banner up, and an army standing in the rain",
    portrait: "contacts/up-to-the-hilt/isobe.jpg",
    greeting:
      "Stand where I can see you. And where I can't see your shadow. I don't want another one.",
  },
  {
    island: "No Offence",
    former: "The Inverted Witness",
    name: "Lord Hatano",
    description: "Lord Hatano looks down. His men stand in the rain below the shuttered castle.",
    scene: "A castle with every blind down, and an army standing in the rain",
    portrait: "contacts/up-to-the-hilt/hatano.jpg",
    greeting:
      "You find me well, thank you. Keep to the left. That's my wife's shadow, and she isn't in the mood.",
  },
  {
    island: "Breath",
    former: "The Unfinished Well",
    name: "Tome",
    description: "Tome tilts her head to listen at a bench covered with bamboo and shavings.",
    scene: "A bamboo grove that creaks, and a workshop with one guard",
    portrait: "contacts/up-to-the-hilt/tome.jpg",
    greeting: "Listen. No, go on, listen. ...No. I thought that I heard one.",
  },
] as const;
export const notices = [
  {
    island: "Redeemable",
    notice: "UMBRELLAS, POTS, COMBS. No questions. Back door for no questions.",
    first:
      "Front door? Nobody uses the front door. I had to move a plant. Well, sit down, you're dripping on a tea set. I lend money on things. Pots, combs, a very good umbrella. What's through there? Nothing's through there. It's a big door because it was cheap. Are you hungry? You've a face like a man who's about to tell me that it's for a friend.",
  },
  {
    island: "Offence",
    notice:
      "WAR. The ninth, at dawn. Please bring your own sword. Those with a cold, a bad shoulder or a prior engagement should apply to the steward. (The steward's box has 1,106 letters in it.)",
    first:
      "You have come at a grave hour. I am at war. Lord Hatano has stepped on my shadow, here, about where the neck would be, in front of sixty guests and a man with a flute. I said nothing. I finished my plum. But blood will have to... there'll have to be a good deal of... Do you know anything about wars? I have the hat for it. I'm told that there's usually a list.",
  },
  {
    island: "No Offence",
    notice: "VISITORS WILL KINDLY KEEP THEIR SHADOWS WITH THEM.",
    first:
      "Is it noon? Then come in quickly and stand on the mat. I go out for a quarter of an hour, when there aren't any. Shadows. I've stepped on one man's and I've started a war, and do you know how many of the bastards there *are*, by four o'clock? They go right across the road. I've not been to see my own horse since the plum blossom.",
  },
  {
    island: "Breath",
    notice: "Rain on the harbour. / Somebody is in a vat. / FREE FRUNKLE. More rain.",
    first:
      "If it's a flute you're after, I've only the one size. I don't know why they all want them that long. They come after dark, they don't want holes, they don't want a case, they want it to weigh 'about the same'. The same as *what?* I say, shall I show you how to hold it? And they go red, and give me the money, and run.",
  },
] as const;
export const moments = [
  {
    text: "The armies face each other, hands on hilts. Nobody has planned anything after this.",
    right: "Nobody may draw until the rain stops.",
    wrong: ["Begin!", "After you."],
    after: "It has never stopped.",
  },
  {
    text: "The champions walk toward each other, pass and stand still, back to back. Somebody is supposed to fall over.",
    right: "I have never seen anything so fast.",
    wrong: ["Was that it?", "Do it again, slower."],
    after: "Both of them fall over, very gratefully.",
  },
  {
    text: "The two lords are alone in the middle. Everybody is watching. They are going to have to do something.",
    right: "Mind his shadow.",
    wrong: ["Well, one of you has to.", "Show him your sword."],
    after: "Lord Hatano steps carefully round it. Honour is satisfied.",
  },
] as const;
export const memories = {
  "Mrs. Oribe": {
    force: [
      "I've put your name on a ticket. It's the only name in the shop. I haven't written down a reason, because I couldn't think of one.",
    ],
    amends: {
      label: "Pay for the door",
      costs: {
        coin: 50,
      },
      lines: [
        "You paid for that door. And you've stopped coming in by the front. I've put a reason on your ticket. No, you can't see it. I don't show people.",
      ],
    },
    second: {
      doors: {
        lines: [
          "I sell a lot of umbrellas now. They come in by the front. They say good morning. It's very nice. And I go through to the back, and there's all that *floor*. I used to know how everybody was, you see. Now I have to ask, like anybody else.",
        ],
      },
      battle: {
        lines: [
          "I've had eleven new ones since the battle. They say, 'After what we all went through on the ninth, Mrs. Oribe, I'm ashamed to say it.' I nearly told one. I had my mouth open. Then I gave him a biscuit. You tell me something. Anything. It needn't be good.",
        ],
      },
    },
  },
  "Lord Isobe": {
    force: [
      "I told them to stand down. I said that it was mercy. A thousand men breathed out. You could have taken this place with a *broom*, and you brought guns.",
    ],
    amends: {
      label: "Mend the granary roof",
      costs: {
        coin: 50,
      },
      lines: [
        "You came back and mended the granary roof. You couldn't have known what that... No. You couldn't. You may sit down. Not there. There.",
      ],
    },
    greetings: {
      doors:
        "Number eighty-eight. He read it out loud. He said, 'Roofs?' and I said yes, and he said, 'Mine was my girl.' And then neither of us could think of one thing to say, so he asked me whether I was all right. I said that I'd need to sit down.",
      battle:
        "You saw how near it was. If that rain had stopped I don't know what I'd have done. I've had a letter from him. Eleven pages, extremely rude. I've read it twice. I'm going to be *very* unpleasant about his handwriting.",
    },
  },
  "Lord Hatano": {
    force: [
      "My daughter threw a pot at you. I want it known that she was the only person here who did anything, and that I've never been so proud, or so tired.",
    ],
    amends: {
      label: "Apologise on your knees",
      costs: {
        coin: 50,
      },
      lines: [
        "She says that you apologised to her. On your knees, in front of the cook. I've been trying to manage that for a year. Show me how you did it.",
      ],
    },
    greetings: {
      doors:
        "They all know about the fever. Two hundred men have asked me how she is. She's *mortified*, she's thirty, she wants to know why I told everybody she was sweaty. I've been out at four in the afternoon. I trod on eleven people. They said good evening.",
      battle:
        "I went round it. Did you see? In front of everybody. A good wide step. I thought, he'll know what I mean by that. He hasn't said that he does. But he's written to me, and he's been so *rude*, and I can tell that he took all evening over it.",
    },
    second: {
      doors: {
        lines: [
          "I beat him on Tuesday. He'd left a piece where I couldn't miss it. I said, 'Did you do that on purpose?' and he said, 'Did *you?*' and I knew what he meant, and I said no, and he said, 'No, I know.' Forty years. It took about as long as buying a fish.",
        ],
      },
      battle: {
        lines: [
          "He's stopped writing. Nine days now. I went up on the wall, and he wasn't on his. You go about. You could find out whether he's... I can't *ask*. We're sworn enemies. Just see if his light's on.",
        ],
      },
    },
  },
  Tome: {
    force: ["You've trodden on nineteen. I'd cut them on Monday. They'd have been lovely."],
    amends: {
      label: "Sand the bamboo",
      costs: {
        coin: 50,
      },
      lines: [
        "You've sat there and sanded all day, and you're no good at it. All right. Here. It's got holes in. Learn something.",
      ],
    },
    greetings: {
      doors:
        "So they were never flutes. He came and told me himself, Lord Hatano, on his knees on my floor. I said, well, they're flutes *now*. I've got a queue. I'm putting the holes in for nothing.",
      battle:
        "Another six this week. Long, no holes, about the same weight. I don't mind now. One of them plays. You only need the one, and then the rest are just late.",
    },
    second: {
      doors: {
        speaker: "Jiro",
        lines: [
          "My father's learning it as well. The flute. He's worse than me. We sit on the step, and nobody talks, and it's horrible, and I don't want to be anywhere else.",
        ],
      },
      battle: {
        speaker: "Jiro",
        lines: [
          "I told him. Only him. I said, 'Mine's bamboo,' and he went white, and he said, 'Well, we won't tell your mother.' He didn't say about his. I waited. It's all right. I'll ask him again when I'm eighteen.",
        ],
      },
    },
  },
};
export const doorsWhy = {
  speaker: "Jiro",
  lines: [
    "Why did you show them? My father was there. He found his ticket. It was for my *boots*. He'd have died sooner than let me know that.",
  ],
  answers: [
    {
      label: "They were all lonely.",
      reply: [
        "He still is. He's only lonely with everybody looking. ...He did walk home with me, though.",
      ],
    },
    {
      label: "It wasn't mine to keep.",
      reply: ["It wasn't yours to *give*, either."],
    },
    {
      label: "I don't know.",
      reply: [
        "He asked me that. He said, 'Why would somebody do that?' I said that you'd probably have a reason. I'll tell him you haven't.",
      ],
    },
  ],
};
export const battleWhy = {
  speaker: "Jiro",
  lines: [
    "I know what you did. I was at the back. I saw my father with his hand on his sword, and he was shaking, and I know why, and he doesn't know that I know. Why didn't you just tell them?",
  ],
  answers: [
    {
      label: "They were all lonely.",
      reply: ["Then you left them like it."],
    },
    {
      label: "It wasn't mine to keep.",
      reply: [
        "So you gave it back. I suppose that somebody has to carry it. I just thought that it'd be somebody older than me.",
      ],
    },
    {
      label: "I don't know.",
      reply: ["That's what I'd have said. I'd have had my hand on my sword when I said it."],
    },
  ],
};

export const HILT = "Up to the Hilt";
export const [shop, offence, noOffence, breath] = locals;
export const jiro = {
  name: "Jiro",
  description: "Jiro, seventeen, stands guard in a straw cape at the workshop gate.",
  portrait: "contacts/up-to-the-hilt/jiro.jpg",
};
export const tune = {
  name: breath.name,
  description: "Tome laughs as Jiro blows into the flute with his eyes shut.",
  portrait: "contacts/up-to-the-hilt/tune.jpg",
};
export const storeroom = {
  name: shop.name,
  description: "Mrs. Oribe stands between long racks of swords, each with a little paper ticket.",
  portrait: "contacts/up-to-the-hilt/storeroom.jpg",
};
export const lords = {
  name: "The ninth",
  description:
    "Lord Isobe and Lord Hatano eye each other across the wet beach between their armies.",
  portrait: "contacts/up-to-the-hilt/lords.jpg",
};
export const pictures = {
  doors: {
    path: "outcomes/up-to-the-hilt/doors.jpg",
    description:
      "Mrs. Oribe looks down as two warriors read the tickets on the racks of pawned swords.",
  },
  battle: {
    path: "outcomes/up-to-the-hilt/battle.jpg",
    description:
      "Two armies face each other on the rainy beach with their hands on their sword hilts.",
  },
};
export const print = { land: "#c5d2d5", ink: "#18384c", seal: "#ae3029", outline: 4, stamp: 10 };
export const rules = {
  level: SEA_LEVELS[5],
  sword: 45,
  plenty: 30,
  few: 3,
  boarding: 0.05,
  talk: 0.4,
  match: 0.2,
  bluff: 0.35,
  day: 9 / 24,
  channel: 500,
  clear: 900,
  wait: 3 * TICKS_PER_SECOND,
  squall: 35 * TICKS_PER_SECOND,
  slow: 0.45,
};
export const labels = {
  ask: "Ask about the sword",
  quiet: "Keep it to yourself",
  light: "Lord Isobe has a cold. His light is on.",
  report: "Tell Lord Hatano his light is on",
  melon: "Lord Hatano sends a melon.",
  wrong: "Four thousand hands tighten and nobody breathes.",
  bow: "Bow first",
  blink: "The guards blink.",
  guards:
    "Guard boats from both sides block the channel and stare. Hold still until they blink, or bow first.",
  rain: "A squall comes straight down.",
  late: "They've called the bluff. No shooting this round.",
  gone: "They back down without a shot.",
  visitors: {
    doors: "The two lords are on holiday together. They bow to everybody, including the gulls.",
    battle:
      "Mrs. Oribe sits on the harbour wall with her shoes off, and tells Clara that she's in umbrellas.",
  },
  ferry: "The ferry for the battle.",
  prompt: "Prompt",
  nib: "Nib",
  arcadia: "Arcadia",
};

export const abroad = {
  sword:
    "It's *clean*. Who keeps a clean sword? What's he been doing with it, his fucking *taxes?* ...Two hundred years. And nobody came. What did they do all *day?*",
  umbrellas: "Ebba had it from a man selling umbrellas.",
  ticket: "Tell her about ticket 1,906",
  pond: "He *pawned* it? What did he get? ...That's more than I got.",
};
