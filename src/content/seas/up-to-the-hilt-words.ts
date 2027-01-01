import { SEA_LEVELS } from "../levels";
import { TICKS_PER_SECOND } from "../tuning";

export const words = {
  oribe: {
    war: "The battle's on the ninth. They've put up *notices*. I've known every one of those boys since he was too short to see over this counter. Now they're all going to walk on to that beach, both armies, and then what? What happens when somebody shouts 'go'? I lie there at night and I count them. I get to about nine hundred, and then I get up and polish something.",
    knows:
      "I know what everybody paid for his umbrella, love, and that's all I'm saying. I'm a terrible liar, so I've spent fifty years changing the subject. If you want to know what's wrong with this war, go and ask the two lords, and young Jiro over at Breath. They might tell a stranger. They won't tell each other.",
    racks:
      "There. That's every sword from both armies. What they've got in their scabbards is bamboo. Every man came in by the back with his collar up, and every one of them said, 'Mrs. Oribe, I'm the only man who has ever sunk so low.' And I said, 'I expect so, dear,' and gave him a ticket. What was I going to say? 'You're number four hundred and *twelve?*'",
    reasons:
      "Go on, read the tickets. I don't put names, only what he needed the money for. Roofs. Medicine. That one's a hat. In two hundred years nobody has ever pawned a sword for anything he ought to be ashamed of. And they're all so ashamed that they can't fucking *look* at each other.",
    peace:
      "My great-great-grandmother wrote those two. There was a war on, a real one, and both lords crept in on the same afternoon to sell their swords. They stood one at each end of the counter, with the swords behind their backs. It went on so long that the tea got cold. She made some more, and one of them laughed, and that was the end of the war. That's your great peace. There's a statue of it somewhere with a *dove*.",
    key: "Here's the key. I've never told anybody, and nor did my mother, so you'll have to be the one who opens it. No, take it. I'm not angry. I just don't want to see it go in the lock.",
    battle:
      "So they've all gone home, and every one of them still thinks he's the only one. And I go on saying 'I expect so, dear.' Well, it's what I'm for. Nobody *died*. You'll come and see me, won't you? You're the only person I can talk to about it. You've no idea how nice it is to just say it out loud.",
    sale: "That's a good one. He looked after it. Don't wave it about in here. Other way up, love. And if anybody ever asks you to show it to him, say no, and look insulted. It's worked on this lot for two hundred years.",
  },
  isobe: {
    melon:
      "Grievance one. He stepped on my shadow. Grievance two. He... well, he sent me a melon when my mother died. He carried it over himself, and it was a *very* heavy melon. No, that isn't a grievance. Put down that it was overripe. It wasn't, though. It was a lovely melon. Cross that out.",
    grievance:
      "No. He has never once asked me whether I'm all right. We've been neighbours for forty years. Every evening I stand on my wall, and he stands on his, and we both look *furious*. Write that down. No, don't make it any longer. That'll do for all eleven. Finish it off neatly, and the island's yours.",
    sword:
      "I shall tell you something, and then we'll never look each other in the eye again. There was a storm. The village had no roofs, and there were children sleeping in the granary. So I pawned my sword. This one's bamboo. It's a *stick*. I've a thousand men out there with good steel in their hands. I'm the only one who hasn't any. They'd die for me, and they're following a man with a fucking garden cane.",
  },
  hatano: {
    apology:
      "It was an accident. I was looking at the plum blossom, and I took a step back to see it better, and I heard him breathe in. I ought to have gone down on my knees that minute. I gave him a nod, like a man buying fish. Now he thinks I did it on *purpose*. All I want is to bow to him properly and say sorry. Help me do that, and the island's yours. But I can't bow, and I can't tell you why.",
    sword:
      "Very well. My sword's bamboo. It weighs nothing, so if I lean past here it slides out of the scabbard, and everybody will see. I've tried string. My daughter had a fever, and the doctor wanted paying, so I pawned the real one. I thought I'd have it back by spring. She's thirty now. She's upstairs. You'll have heard her. It's the best bargain anybody ever made, and I've been sick about it every day for twenty-six years. I'm the only man here who has ever done such a thing.",
    bow: "Is the sword staying in? Am I all the way down? I can see my own *feet*! I haven't been down here since I was a young man! Leave me here a minute. It's very peaceful. Nobody tells you that.",
    caterer:
      "I can bow now, so I set off to apologise, and there was a man outside nailing up a notice. The battle's been announced, for the ninth. There's a *caterer*. You can't apologise to somebody once there's a caterer. Still, you did what I asked, and the island's yours. You won't tell anybody what's in my scabbard, will you?",
  },
  tome: {
    stopping:
      "I've sold two thousand, two hundred and fifteen flutes, and I've never heard one played. My mother used to say it isn't a flute until somebody's played it, so all I've made is a lot of sticks. I go out on the step of an evening and listen. There's so *many* of them. They can't all be shy. I've a mind to stop. Jiro on the gate bought one. Get him to play it for me, and you can have the island.",
    guard:
      "Halt! Oh, good. Thank you. People usually do stop, and then I don't know what comes next. I'm Jiro. I'm guarding. It's very dangerous here. There was a goose. Please don't look at my sword.",
    sword:
      "You can't tell anyone. My father always said I'd have his sword when I was seventeen. On my birthday he gave me the scabbard, and it was *empty*, and he wouldn't look at me. I said thank you. I said it was perfect. Then I bought a flute from Tome, because it was the right length, and that's what I've got in there. I told her I was musical. Everybody else here has a real sword. I'm the only one.",
    tune: "He's only had holes in it for an hour. That's 'The Carter's Daughter'. It's supposed to be 'The Carter's Daughter'. He's holding it upside down, and he's spitting. Oh, listen to that. Oh, that's *shit*. Don't you dare tell him to stop. You can have the island, you can have anything. Jiro! From the beginning!",
    draw: "Did you hear it? Early this morning, from over the water? My flutes! Two thousand of them, all at *once*. They've been practising in secret, the sly buggers, and that was the concert. Don't anybody tell me it was something else. I know what I heard.",
  },
  note: "A note comes from Mrs. Oribe, the pawnbroker at Redeemable. 'Three people have now told you the same secret, and each of them thinks that he is the only one. Please come by the back door.'",
  racks:
    "Mrs. Oribe shows you the storeroom behind her shop. It has 2,214 swords in it, in racks, and she polishes every one of them herself, a rack a day. Each sword has a paper ticket. There's no name on it. It has a number, and the reason he needed the money.",
  tickets:
    "88 · A roof. 412 · Daughter. Fever. (Got better.) 413 · Wanted to buy his wife a hat. Stood outside for two hours first. 1,077 · The horse was old and he couldn't. He just couldn't. 1,906 · Says he's a king. Soaking wet. Didn't ask for much. 2,214 · Says it's for a friend. They all say it's for a friend.",
  tired:
    "The first two tickets are two hundred years old, and both have the same date. Ticket 1 has the crane of Lord Isobe's family on it. Ticket 2 has the wave of Lord Hatano's. The reason on both is the same: Tired.",
  afterwards: {
    doors: [
      "Nobody has to worry about a sword falling out now, so everybody bows all the way down. They had forgotten how, and there are some bad backs. Nobody can quite look at anybody else yet.",
      "Every warrior knows that he was never the only one. He also knows that everybody has read his ticket, and one of them is being asked a lot about the hat. The two lords play a board game on Tuesdays, badly, without talking.",
      "Mrs. Oribe has lost her trade, because there's no secret left to keep. She kept it for fifty years, and her mother kept it before her, and it was good work.",
    ],
    battle: [
      "The ninth is a holiday now. Old men tell children how close it was.",
      "The warriors still stand in the rain, looking dangerous. Each of them thinks he's the only one with a bamboo sword, and that he got away with it. The two lords write each other stiff letters, and look forward to the answers.",
      "Mrs. Oribe still has her trade, and all two thousand secrets, and nobody to talk to about them except you.",
    ],
  },
  beach:
    "It's dawn on the ninth, and it's raining. Both armies are on the beach outside Mrs. Oribe's shop, and every sword out there is bamboo. You can open the storeroom and show them all the truth. Or you can be the umpire, and get them through a whole battle without anybody drawing. Either way, Redeemable is yours.",
  doors:
    "The storeroom doors swing open, and both armies can see the swords. Nobody says anything for a long time. Then somebody finds his own ticket, and reads it, and then he reads the one beside it.",
  draw: "Everybody draws. Two armies hold up two thousand swords in the rain, and every sword on that beach is bamboo. The wind gets into them, and they all whistle, one low note each, and it's very nearly a chord.",
  shut: "Nobody has seen it except you. Every man there has his eyes screwed shut, because he can't bear to watch everybody find out about him. After a while they all put their swords away again, by feel. Lord Isobe says, in a high voice, that he thinks they've made their point.",
  listen: "Across the water, Tome has put down her knife to listen.",
  end: "The battle takes nine hours, and nobody draws. One man catches a cold. Bernard, your cook, sells out of onions by four o'clock, and says it was the best battle he has ever been to.",
  letter:
    "Is it true that they stand in the rain all day with their hands on their swords, looking cross? Lewis tried it in the kitchen with the bread knife. He did an hour and twenty minutes, and then he said he'd never been so lonely in his life. I was in there with him. What are they all so angry about?",
  ferry:
    "It was due at dawn on the ninth, and it arrived at dawn on the ninth. I looked for somebody to tell. They were all busy having a war.",
} as const;
export const locals = [
  {
    island: "Redeemable",
    former: "The Hollow Hand",
    name: "Mrs. Oribe",
    description: "Mrs. Oribe smiles over the tea tray. The storeroom doors behind her are shut.",
    scene: "A small shop with a very large storeroom, and a back door with a worn step",
    portrait: "contacts/up-to-the-hilt/oribe.jpg",
    greeting:
      "Mind the back step. It's been worn down by two hundred years of men trying to be quiet. Tea?",
  },
  {
    island: "Offence",
    former: "The Awake Window",
    name: "Lord Isobe",
    description: "Lord Isobe in a tall black hat. Red banners fly over his men in the rain.",
    scene: "A castle with every banner up, and an army standing in the rain",
    portrait: "contacts/up-to-the-hilt/isobe.jpg",
    greeting:
      "Stand where I can see you, and keep your feet off my shadow. I've already got one war.",
  },
  {
    island: "No Offence",
    former: "The Inverted Witness",
    name: "Lord Hatano",
    description: "Lord Hatano looks down. His men stand in the rain below the shuttered castle.",
    scene: "A castle with every blind down, and an army standing in the rain",
    portrait: "contacts/up-to-the-hilt/hatano.jpg",
    greeting:
      "I'm very well, thank you. Would you keep to the left? That's my wife's shadow on the right, and she isn't in the mood.",
  },
  {
    island: "Breath",
    former: "The Unfinished Well",
    name: "Tome",
    description: "Tome tilts her head to listen at a bench covered with bamboo and shavings.",
    scene: "A bamboo grove that creaks, and a workshop with one guard",
    portrait: "contacts/up-to-the-hilt/tome.jpg",
    greeting:
      "Listen. No, go on, listen. ...No. I thought I heard somebody playing one of my flutes.",
  },
] as const;
export const notices = [
  {
    island: "Redeemable",
    notice: "UMBRELLAS, POTS, COMBS. No questions. Back door for no questions.",
    first:
      "You came in by the front door? Nobody uses the front door. I had to move a plant. Well, sit down, you're dripping on a tea set. I'm Mrs. Oribe. I lend money on things. Pots, combs, a very good umbrella. What's through there? Nothing's through there. It's a big door because it was cheap. Are you hungry? You've got the face of somebody who's about to tell me it's for a friend.",
  },
  {
    island: "Offence",
    notice:
      "WAR. The ninth, at dawn. Please bring your own sword. Those with a cold, a bad shoulder or a prior engagement should apply to the steward. (The steward's box has 1,106 letters in it.)",
    first:
      "You have come at a grave hour. I am at war with Lord Hatano. He stepped on my shadow at the plum blossom party, here, about where the neck would be, in front of sixty guests. I said nothing. I finished my plum. But blood will have to... there'll have to be a good deal of... Do you know anything about wars? I have the hat for it. I'm told that one has to send a list.",
  },
  {
    island: "No Offence",
    notice: "VISITORS WILL KINDLY KEEP THEIR SHADOWS WITH THEM.",
    first:
      "Is it noon? Then come in quickly, and stand on the mat. I only go out at noon now, for a quarter of an hour, when there aren't any shadows. I trod on Lord Isobe's at the plum blossom party, and it's started a war. Do you know how many of the bastards there *are*, by four o'clock? They go right across the road. I haven't been to see my own horse since.",
  },
  {
    island: "Breath",
    notice:
      "A poem on the teahouse wall. Rain on the harbour. / Somebody is in a vat. / FREE FRUNKLE. More rain.",
    first:
      "If you're after a flute, I only do the one size. I don't know why they all want them that long. Warriors, they are. They come after dark, they don't want any holes in it, and they want it to weigh 'about the same'. The same as *what?* I ask if they'd like me to show them how to hold it, and they go red, and give me the money, and run.",
  },
] as const;
export const moments = [
  {
    text: "You're the umpire. The two armies face each other, hands on their swords. This is as far as anybody has planned.",
    right: "Nobody may draw until the rain stops.",
    wrong: ["Begin!", "After you."],
    after:
      "It has never stopped raining here. Two thousand men take their hands off their swords, and try not to look pleased.",
  },
  {
    text: "Each army sends out its champion. They walk toward each other, pass, and stand still, back to back, as if they'd both struck. Neither of them has touched his sword. Somebody is supposed to fall over.",
    right: "I have never seen anything so fast.",
    wrong: ["Was that it?", "Do it again, slower."],
    after: "Both champions fall over, very gratefully. Both armies cheer.",
  },
  {
    text: "Now Lord Isobe and Lord Hatano are alone in the middle of the beach. Everybody is watching. They're going to have to do something.",
    right: "Mind his shadow.",
    wrong: ["Well, one of you has to.", "Show him your sword."],
    after:
      "Lord Hatano looks down, and steps very carefully round Lord Isobe's shadow. Everybody sees him do it. Honour is satisfied, and the battle is over.",
  },
] as const;
export const memories = {
  "Mrs. Oribe": {
    force: [
      "I've written you a ticket for what you did here. I never put names, but I've put yours. There's a space for the reason, and I've left it empty, because I couldn't think of one.",
    ],
    amends: {
      label: "Pay for the door",
      costs: {
        coin: 50,
      },
      lines: [
        "You've paid for the door you broke, and you've stopped coming in by the front. So I've put a reason on your ticket. No, you can't see it. I don't show people.",
      ],
    },
    second: {
      doors: {
        lines: [
          "I sell a lot of umbrellas now. They come in by the front, and they say good morning, and it's very nice. Then I go through to the back, and the racks are half empty, and there's all that *floor*. I used to know how everybody was, you see. Now I have to ask, like anybody else.",
        ],
      },
      battle: {
        lines: [
          "I've had eleven new men in since the battle. They say, 'After what we all went through on the ninth, Mrs. Oribe, I'm ashamed to ask.' I nearly told one of them that it was the whole army. I had my mouth open. Then I gave him a biscuit. Go on, you tell me a secret. Anything. It needn't be good.",
        ],
      },
    },
  },
  "Lord Isobe": {
    force: [
      "When you attacked, I told my men to stand down. I said that it was mercy, and a thousand men breathed out. You could have taken this place with a *broom*, and you brought guns.",
    ],
    amends: {
      label: "Mend the granary roof",
      costs: {
        coin: 50,
      },
      lines: [
        "You came back and mended the granary roof. You couldn't have known what the roofs here have cost me... No. You couldn't. You may sit down. Not there, that's my shadow. There.",
      ],
    },
    greetings: {
      doors:
        "Lord Hatano found my ticket. Number eighty-eight. He read it out loud, and he said, 'A roof?' and I said yes, and he said, 'Mine was my girl.' Then neither of us could think of one thing to say. So he asked me whether I was all right. Forty years I'd waited for that. I said I'd need to sit down.",
      battle:
        "You saw how near we came to a battle. If that rain had stopped, I don't know what I'd have done. Lord Hatano has written to me since. It's eleven pages, and extremely rude. I've read it twice. I'm going to write back and be *very* unpleasant about his handwriting.",
    },
  },
  "Lord Hatano": {
    force: [
      "When you attacked, my daughter threw a pot at you. I want it known that she was the only person here who did anything. I've never been so proud, or so tired.",
    ],
    amends: {
      label: "Apologise on your knees",
      costs: {
        coin: 50,
      },
      lines: [
        "My daughter says you apologised to her. On your knees, in front of the cook. I trod on a man's shadow, and all I could manage was a nod. Show me how you did it.",
      ],
    },
    greetings: {
      doors:
        "Everybody has read my ticket, so they all know about the fever. Two hundred men have asked me how my daughter is. She's thirty, and she's *mortified*. She wants to know why I told the whole army that she was sweaty. I went out at four in the afternoon today. I trod on eleven people's shadows. They said good evening.",
      battle:
        "I went round his shadow. Did you see? In front of everybody, a good wide step. I thought he'd know what I meant by it. He hasn't said that he does. But he's written to me, and he's been so *rude*, and I can tell it took him all evening.",
    },
    second: {
      doors: {
        lines: [
          "I beat Lord Isobe at the board game on Tuesday. He'd left a piece where I couldn't miss it. I said, 'Did you do that on purpose?' and he said, 'Did *you?*' I knew he meant the shadow. I said no. He said, 'No, I know.' All that trouble, and it took about as long as buying a fish.",
        ],
      },
      battle: {
        lines: [
          "Lord Isobe has stopped writing to me. It's been nine days. I went up on my wall last night, and he wasn't on his. You get about. You could find out whether he's... I can't *ask*. We're sworn enemies. Just go over to Offence, and see if his light's on.",
        ],
      },
    },
  },
  Tome: {
    force: [
      "Your crew have trodden on nineteen of my flutes. I only cut them on Monday. They'd have been lovely.",
    ],
    amends: {
      label: "Sand the bamboo",
      costs: {
        coin: 50,
      },
      lines: [
        "You've sat there and sanded bamboo all day, and you're no good at it. All right, I forgive you. Here, have a flute. It's got holes in. Learn something.",
      ],
    },
    greetings: {
      doors:
        "So none of them were ever flutes. They were *swords*. Lord Hatano came and told me himself, on his knees on my floor. I said, well, they can be flutes now. There's a queue out there of men who want to learn. I'm putting the holes in for nothing.",
      battle:
        "I've sold another six this week. Long, no holes, about the same weight. I don't mind it now. One of them gets played. You only need the one, and then the rest are just late.",
    },
    second: {
      doors: {
        speaker: "Jiro",
        lines: [
          "My father's learning the flute as well. He's worse than me. We sit on the step and practise, and nobody talks, and it sounds horrible, and I don't want to be anywhere else.",
        ],
      },
      battle: {
        speaker: "Jiro",
        lines: [
          "I told my father. Only him. I said, 'My sword's bamboo,' and he went white, and he said, 'Well, we won't tell your mother.' He didn't say that his is too. I waited. It's all right. I'll ask him again when I'm eighteen.",
        ],
      },
    },
  },
};
export const doorsWhy = {
  speaker: "Jiro",
  lines: [
    "Why did you open the doors? My father was there. He found his ticket, and I read it over his shoulder. He'd pawned his sword to buy me *boots*. He'd have died sooner than let me know that.",
  ],
  answers: [
    {
      label: "They were all lonely.",
      reply: [
        "My father still is. He's just lonely with everybody looking. ...He did walk home with me, though. He doesn't, usually.",
      ],
    },
    {
      label: "It wasn't mine to keep.",
      reply: ["It wasn't yours to *give away*, either. It was my father's."],
    },
    {
      label: "I don't know.",
      reply: [
        "My father asked me that. He said, 'Why would somebody do that to us?' I said you'd probably have a reason. I'll tell him you haven't.",
      ],
    },
  ],
};
export const battleWhy = {
  speaker: "Jiro",
  lines: [
    "I know what you did. I was at the back. I saw my father with his hand on his sword, and he was shaking. I know his sword's bamboo, and he doesn't know that I know. You could have told them all that they were the same. Why didn't you?",
  ],
  answers: [
    {
      label: "They were all lonely.",
      reply: ["They still are. You had the key, and you left them like it."],
    },
    {
      label: "It wasn't mine to keep.",
      reply: [
        "So you gave the secret back to Mrs. Oribe. And to me. I suppose somebody has to carry it. I just thought it'd be somebody older than me.",
      ],
    },
    {
      label: "I don't know.",
      reply: [
        "That's what I'd have said, too. But I'd have had my hand on my sword when I said it.",
      ],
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
  light: "Lord Isobe is in bed with a cold, and that's why he hasn't written. His light is on.",
  report: "Tell him Lord Isobe's light is on",
  melon:
    "Lord Hatano says that it's no concern of his. Then he goes and picks out a melon, the heaviest in the house, and has it sent over.",
  wrong:
    "That was the wrong thing to say. Four thousand hands tighten on two thousand swords, and nobody breathes. Say something else, quickly.",
  bow: "Bow first",
  blink: "The guards blink, and their boats let you through.",
  guards:
    "Guard boats from both armies block the channel and stare at you. Drop your sails and hold still until they blink, or bow first.",
  rain: "A squall comes straight down and knocks the wind out of your sails.",
  late: "They've called your bluff. You can't shoot this round.",
  gone: "You put a hand on your sword and look offended. They back down without a shot.",
  visitors: {
    doors:
      "Lord Isobe and Lord Hatano are here on holiday together. They bow to everybody, including the gulls.",
    battle:
      "Mrs. Oribe is here for the afternoon. She sits on the harbour wall with her shoes off, and tells Clara that she's in umbrellas.",
  },
  ferry: "I was asked to lay on a ferry to the battle at Up to the Hilt.",
  prompt: "Prompt",
  nib: "Nib",
  arcadia: "Arcadia",
};

export const abroad = {
  sword:
    "So that's one of those pawnshop swords. It's clean. Who keeps a clean sword? What's he been doing with it, his fucking *taxes?* Two hundred years without a fight, and nobody even tried to rob them? What did they do all day?",
  umbrellas:
    "Ebba repeats what you told Jiro, when he asked why you did it. A man selling umbrellas has been passing it on.",
  ticket: "Tell her about ticket 1,906",
  pond: "One of my kings *pawned* his sword? What did he get for it? ...That's more than I got.",
};
