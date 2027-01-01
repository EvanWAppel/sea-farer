/** The slashes in Ur-Gamesh, again are turns. Only the cursor goes in a save. */
export const PEOPLE_TIME = { replyDays: 3, skiffWorth: 1 };
export const PEOPLE_WORDS = {
  cook: "Bernard",
  aboard: "Bernard · Cook",
  clara: "Clara",
  ilku: "Ilku",
  woman: "The woman on the quay",
  captain: "Captain",
  garden: "Ilku is in Clara's garden, tending the beans.",
  heron: "The heron",
  prices: "The heron stands beside a board with the prices on it.",
  rope: "Bring her the shopping",
  stores: "Offer to help",
  skiff: "Leave her the skiff",
  truth: "He's dead. I knew when you asked me.",
  rowing: "Bernard, rowing back",
  step: "Clara, on the step afterwards",
  reason: (answer: string) =>
    `I have your reason here in writing. '${answer}' Your cook told Amat, and Amat told everybody. I have filed it under Reasons. It is a very small drawer.`,
  sat: "I found the saw that those two lads were using. It was still stuck halfway through a tree. I finished the cut for them. Then I didn't know what to do, so I sat down.",
  immer: "Immer",
};

export const INTRO = {
  scene: "The first evening out. Somebody hands you a plate.",
  lines: [
    "There's fish. I should warn you, it's going to be fish most nights.",
    "I'm Bernard. I'm your cook. I came with the boat. I don't think anybody ever hired me. But you nodded at me on the Monday, and I thought, well, that's me taken on, then, and I've been ever so happy.",
  ],
  answers: [
    {
      label: "Of course I knew.",
      reply: ["Oh, good. Only you've been calling me Barry."],
    },
    {
      label: "I thought you were cargo.",
      reply: ["That's all right. I was under the sail with the onions. It's an easy mistake."],
    },
    {
      label: "What's in this?",
      reply: ["Fish.", "I'd leave that bit, though."],
    },
  ],
};

export const WHY = {
  burned: {
    scene: "Bernard has made a stew and hasn't served it.",
    lines: [
      "Can I ask you something? I'm not being funny. There's forty people on that beach who were going to be sacrificed, until you burned the temples down. I've just fed them, and every one of them wanted to know why you did it. I said I'd ask. I said you'd have had a reason.",
      "So what do I tell them?",
    ],
    answers: [
      {
        label: "They tried to kill me.",
        reply: [
          "They did, yes. But that was only the first temple. You burned the other eight after lunch.",
        ],
      },
      {
        label: "They were killing people.",
        reply: [
          "That's what I said you'd say. But one of them asked me why you'd taken eight islands before you started to mind. I gave her some more stew.",
        ],
      },
      {
        label: "I wanted the bitumen.",
        reply: ["Right. I'll tell them you were very moved."],
      },
    ],
  },
  kept: {
    scene: "Bernard is holding a bag of onions as if it belongs to somebody else.",
    lines: [
      "Can I ask you something? I'm not being funny. I was buying these onions, and the woman asked me if I was with you. I said yes, and she wouldn't take my money. I thought that was nice. Then I saw that she wouldn't touch my hand.",
      "The priests asked us if the sacrifices should go on. We only had to say no, and they'd have let everybody go. So why did we say yes? I'd just like to know what to tell her, next time I want onions.",
    ],
    answers: [
      {
        label: "It's their religion, not mine.",
        reply: [
          "That's true. I don't know that it's his, though, the man who's up next. He sells brushes. He only came ashore to sell some brushes.",
        ],
      },
      {
        label: "Somebody else would have done it.",
        reply: ["Would they? There was only us there."],
      },
      {
        label: "I wanted the sea.",
        reply: ["It's a nice sea. I'll go back and pay for the onions."],
      },
    ],
  },
};

export const LETTER = {
  scene:
    "The laundry boat from Ur-Gamesh comes alongside. It hasn't brought any trousers this time. It's brought you a letter from Arcadia, and somebody has ironed it.",
  lines: [
    "Dear [character name], Everybody here is well. We had your flag out on Sunday, and a goose ate some of it, but only the corner. I've put the rest of your empire in the barn, because of the damp.",
    "Is it true that you've been to Ur-Gamesh? I've never been past the second buoy. What's it like there? Do they have a beach? Are the people nice? I'm going to read your answer out to everybody, so they're all waiting, and George has put a chair out. Love, Clara. P.S. I looked after your bucket.",
  ],
  burned: [
    "They were feeding people to their gods. I burned the temples down.",
    "They had some temples. There was a fire.",
    "It was nice.",
  ],
  kept: [
    "They feed people to their gods. I said they could go on.",
    "It's very hot. They have temples.",
    "It was nice.",
  ],
};

export const REPLIES = {
  burned: [
    [
      "I read your letter to everybody. Nobody said anything for a bit, and then Herschel asked if the temples went up with a bang. I said I thought it would be more of a whoosh. He'd like that in writing.",
      "Then a man called Ilku came by on Thursday, all the way from Ur-Gamesh. He says that he was third in the queue to be sacrificed when you burned it down. He'd like to thank you, only he can't stop looking at our stove. So I've let it go out, and we're having salad. He's in the back room, and he can stay as long as he wants.",
    ],
    [
      "I was so sorry to hear about the fire! I do hope it was nobody's fault. We had a collection for the temples. It came to eleven coins and a hen.",
      "Then a man called Ilku came by on Thursday, from Ur-Gamesh, so I gave it all to him, for the rebuilding. He said that he'd been third in the queue to be sacrificed there. You didn't mention that part. He looked at the money for quite a long time. He's in the back room now. He gave me back the hen.",
    ],
    [
      "Thank you for your letter! I was so glad to hear it was nice there. Now, a man called Ilku came by on Thursday, and he says that he was about to be sacrificed, and somebody burned the temples down. I said that must be the other Ur-Gamesh. He said there's only the one.",
      "He told me all of it, and it was you! He cried, but he said it was the good kind. And you never said a word about it in your letter! I think that's modest. I've told everybody that you're modest. He's in the back room, having a lie-down.",
    ],
  ],
  kept: [
    [
      "Thank you for your letter. I read it to everybody, and then I read it again by myself, in case I'd skipped a line. I expect you had a reason for letting them go on. That's what I told everybody.",
      "Now, a lady called Temmet came by on Thursday. She's looking for her cousin, who went up to a temple and hasn't come home. I had your letter in my apron the whole time, and I knew what it said, and I didn't like to be the one to tell her. I gave her some soup. She's in the back room, and I've said that you'll be home soon.",
    ],
    [
      "Thank you for your letter! It sounds lovely and cool, in a temple. Now, a lady called Temmet came by on Thursday. She builds boats. She's looking for her cousin, who went up to a temple and hasn't come home. I said, oh, they have temples, that was in the letter!",
      "She asked what else was in your letter, so I read it to her. It didn't take long. She asked me to turn it over, in case there was some more on the back. I've put her in the back room, and I've said that you'll be home soon, and that you'll know where he is.",
    ],
    [
      "Thank you for your letter! I was so glad to hear it was nice there. I read it to everybody. Now, a lady called Temmet came by on Thursday. She builds boats. She's looking for her cousin, who went up to a temple and hasn't come home, and she'd got as far as us, just asking people.",
      "I told her not to worry, because you'd been there, and you'd said that it was nice. She looked at me for quite a long time. Then she had some soup. I've put her in the back room, and I've said that you'll be home soon, and that you'll know where he is.",
    ],
  ],
};

export const GUEST = {
  kept: {
    scene:
      "Temmet is in Clara's back room. She stands up when you come in, and then she sits down again. There are four soup bowls on the sill, washed.",
    lines: [
      "Oh, it's you. Good. I'm looking for my cousin. He went up to a temple and he never came home, and nobody over there will say why. The priests gave me a form. Ilshu looked in the book, and shut it, and asked after my boats. Clara's been fucking lovely. She gives me soup, and she says that you'll know.",
      "His name's Immer. He's twenty-two. I said he could have my small boat, the one with the patch on it, if he ran some rope up to the temple for me. So it was me that sent him. I still cook his tea every night. I'd just like to know if I should stop.",
    ],
    answers: [
      {
        label: "He's dead. I told them they could go on.",
        reply: [
          "Right.",
          "Well. You said it, anyway. I've asked people on nine islands, and you're the first bastard who's fucking said it. I'll go home tomorrow. Don't come and wave.",
        ],
      },
      {
        label: "I don't know where he is.",
        reply: [
          "No. Well, it's a big place. You'd have noticed the boat, though. I did that patch myself. It looks like a duck. I'll keep cooking his tea, then.",
        ],
      },
      {
        label: "You should stop keeping his tea.",
        reply: [
          "Oh.",
          "How do you— No. Don't. Don't tell me how you know. Not in here, she's just done the floor.",
        ],
      },
    ],
  },
  burned: {
    scene:
      "Ilku is in Clara's back room. He's sitting as far away from the stove as he can get, and the stove isn't even lit.",
    lines: [
      "Clara says it was you who burned the temples. I was third in the queue. Do you want to know what you think about, when you're third? You think, well, there's two in front. That's all. I was quite cheerful. Then there was smoke, and the doors were open, and everybody ran, and I never saw the other two again.",
      "I never asked them their names. We'd been standing there together since breakfast.",
    ],
    answers: [
      {
        label: "Anybody would have thought that.",
        reply: ["Would they? That's all right, then.", "No. It isn't, is it? Thanks, though."],
      },
      {
        label: "I didn't know you were there.",
        reply: [
          "No. But you'd had eight of our islands for a while by then. I did think that somebody might have mentioned us.",
        ],
      },
      {
        label: "What will you do now?",
        reply: [
          "Clara's got me picking beans. I like it. They grow in a nice long row, and I always start at the back.",
        ],
      },
    ],
  },
};

export const ON_STEP = [
  "She asked me if you're really in charge over there. I said you're in charge here too, and look how nice it is.",
  "Oh, I am glad! If you didn't see him, then he might be all right. She's gone to buy him some socks.",
  "She says thank you for having her, and she's washed all the bowls. She'd only used the one.",
];

export const OWED = "You broke my boat, and you still owe me for it. I'm not here about the boat.";

export const DUCK =
  "We did see Immer's boat. It was tied up at the temple steps, and we moved it so that we could get in. It had a patch on it. We'd all said it looked like a duck.";

export const TEA = [
  "What do you want? I'll sell it to you. I'll sell to anybody, it's a shop. That's all you're getting.",
  "Any sign of Immer? No. I've done him fish for his tea. He likes fish.",
  "I've stopped cooking Immer's tea. I still put the kettle on, mind. It's how I know it's six.",
];

export const TRUTH = [
  "I know he is. I've known since Clara's. I wanted to see how long you'd fucking let me go on cooking for him.",
  "He did like you, you know. He said you had a nice boat.",
];

export const ASKS = {
  Hadda: [
    "Our god lives down this well, or something does. Thirty-four years I've sent the sacrifices down to it, and then I've sent the bucket down, and it's always come back up polished. I took that for a thank you. Well, this morning it came back up with a list. Pickles, a comb, a lamp and something to read.",
    "So now I'm lying awake. Has it had hair this whole time? Has it been sitting down there in the dark? I'm not going down there to ask. But you've got a boat. Do its shopping for me, and the island's yours. And get it a nice comb.",
  ],
  Temmet: [
    "That's going to be the best boat I've ever built. It wants one more plank, and that heron's been standing in the way since Monday. Now, it's probably a heron. It looks like a heron. It shits like a heron. But my nan met our god once, Lal-Lal, and she said he was tall, and grey, and he looked at her as if she owed him a fish.",
    "If it's a bird, I've lost four days' work to a bird. If it's Lal-Lal and I shove him, he'll put this whole street underwater. So you do it. Get my boat finished and you can have the island. Do you want to be the one who shoos a god? Because I fucking don't.",
  ],
  "Sister Belet": [
    "Nobody must know this, but I hide people here. They run away from the altars, and I keep them under the floor until I can find them a boat. There's one down there now.",
    'From under the floor: "SHE MEANS ME!"',
    "That's Pirrig. He got off the altar at Erubat by sneezing. They went to fetch him a cloth, and he ran for it. He's been here for nine days, and he's told the baker, the baker's wife, and two priests who had come about the roof. I said that it was the drains. He isn't stupid. He's just so pleased.",
    "I've had a great many people through that floor, and he's the first I've been fond of. But the priests are going to hear him. Would you sail him right out of this sea? The Gatherers will be looking for him. Get him past them, and the island's yours. I'd suggest a barrel. With a lid.",
  ],
} as const;

export const FORCE: Record<string, string[]> = {
  Hadda: [
    "Come in, then. I can't stop you, we've established that. Mind the rope. I had to tie it left-handed, because your big lad stood on my other hand when you took the island. He said sorry, which I thought was nice of him. You didn't say anything. You were looking at the view.",
    "Thirty-four years I've kept this well. People have been brought here to die, and not one of them ever knocked me down on the way past. And I only wanted some shopping done. Pickles, a comb, a lamp and something to read, for whatever's down there. You had a boat. You could have got it a comb.",
    "It still sends the shopping list up. Same four things, every morning. I haven't told it about you.",
  ],
  Temmet: [
    "You put your foot through my boat. I'd spent nineteen weeks on that, and you used it as a step. The heron got out of your way, you'll notice. The heron's got manners.",
    "I'll tar your hull. I'll take your money. I'm not daft, you've got guns. But I liked you, you prick. When you came in, I thought, there's somebody who looks after a boat.",
  ],
  "Sister Belet": [
    "I've swept up, mostly. You came in here with a crew of armed men to take an empty room. I did tell you there was nobody here. I tell everybody that. You're the first who didn't care whether it was true.",
    "There was somebody, as it happens. I hide people from the priests. Pirrig was under the floor, just where you're standing, and he didn't make a sound. You've never met Pirrig. He's the loudest man I know, and you frightened him quiet.",
  ],
  Kubbat: ["The lake says no hard feelings. I'd like it known that there are some on this side."],
  Amat: [
    "Your lot broke my finger when you took the island. I've got nine that still work, and I've washed you a cup with them. Don't say I never do anything for you.",
  ],
  Ilshu: [
    "When you took the island you broke the door, two shelves and my wrist. I have made out the receipt left-handed. I apologise for the writing.",
  ],
  Ennan: [
    "You put my head through the worst pan in the shop. Went straight in. I've had to mark it up as a hat.",
  ],
  Dakku: [
    "You hit me with a chair, and then you took my mountain. I've been hit before, but it was by a deer, with its own antlers, and it meant it. I didn't mind the hitting. I minded it being furniture.",
  ],
};

/** The full account is given once. Keep their own words as the greeting afterwards. */
export const GRUDGE: Record<string, string> = {
  Hadda: "Come in, then. I can't stop you, we've established that.",
  Temmet:
    "You put your foot through my boat. I'd spent nineteen weeks on that, and you used it as a step.",
  "Sister Belet": "You came in here with a crew of armed men to take an empty room.",
};

export const BOUGHT: Record<string, string> = {
  Hadda:
    "So you've bought the island. It says here that I get to keep the rope. You never asked me if anything was the matter, did you? Whatever's down the well has sent me up a shopping list. It's all right. I'll see to it myself.",
  Temmet:
    "You've bought the place, then, with that heron still standing on my boat. He might be our god, you know. Have you told the heron? I'd tell the heron.",
  "Sister Belet":
    "It's a generous price for an empty room. I did think that you might ask what you were buying. There's a runaway hiding under the floor. You needn't stand so still. He's under your left foot.",
  Kubbat: "The lake says that you paid too much for the island. It's thrilled. It gets a third.",
  Amat: "All that money for an island that makes beer, and you never asked if the beer was any good. It's a bit thin. I'd have told you.",
  Ilshu:
    "Paid in full. I have been through it four times. I was hoping you'd owe us something, so that you would have to come back.",
  Ennan: "You paid what I asked. Nobody pays what I ask. I've felt sick ever since.",
  Dakku: "You bought the mountain. I went up and told it. It wanted to know who'd been selling.",
};

export const ROPE = {
  lines: [
    "Well, look at you. Pickles, a comb, a lamp and something to read. So you did know how to help, then.",
    "But I can't haul the bucket, can I, with this hand. Your big lad could. He's been back twice on his own to say sorry, did you know that? He brought me a chair. So here's what it costs. He stays here for good, and he works the rope. And you sail one short, and think of me whenever something needs lifting.",
  ],
  answers: [
    {
      label: "He stays.",
      picture: {
        path: "outcomes/ur-gamesh/rope.jpg",
        description: "Hadda smiles from her chair as the big lad hauls the rope up the well.",
      },
      reply: [
        "Good. You can come and look at the well again, if you like. I'll count the rope when you've gone. I'd be a fool not to.",
      ],
    },
    {
      label: "I need him aboard.",
      reply: ["Then take your fucking pickles. Leave the comb."],
    },
  ],
};

export const HADDA = {
  burned: {
    scene: "Hadda has her good shoes on. They're too small for her.",
    lines: [
      "The well's sent a note up. It isn't a shopping list this time. It just says, 'Quiet lately.'",
      "Thirty-four years I've stood at the top of this well, and I never once shouted hello. I was scared that somebody would shout back. But nobody's been put down there since your fire, and I think it's lonely. So I'm going down. I'm only going to say hello. And I want you on the rope, not one of your lads. You.",
    ],
    answers: [
      {
        label: "Hold the rope.",
        reply: [
          'You let the rope out for a very long time. When she comes back up, somebody has combed her hair. "It\'s very clean down there," she says. She puts the kettle on. Then she sends the bucket back down with a cup of tea in it.',
        ],
      },
      {
        label: "Stay up here.",
        reply: [
          "I told all those people that it was fine down there, and now it's my turn, you'd have me stay up here.",
          "No, I'll write back instead. I'll put a pencil in, so that it can answer.",
        ],
      },
    ],
  },
  kept: {
    scene: "There's a new comb on Hadda's shelf, still wrapped in its paper.",
    lines: [
      "I asked that tinker his name. I'd never asked any of them before, and I won't do it again. He was called Tam. He'd mended my bucket while he was waiting. He had that comb in his pocket, brand new, and he asked me to see that his wife got it. Then he told me to mind the step. Me! And he went down.",
      "I don't know where she lives. She'll be standing on a quay somewhere, waiting for him, they always are. You get about. Take it to her, would you? I can't have it in the house.",
    ],
    answers: [
      {
        label: "Take the comb.",
        reply: ["Thank you. She wanted one with wide teeth. He told me twice."],
      },
      {
        label: "I can't take that.",
        reply: ["No. I don't suppose you can. I'll put it back where I can see it, then."],
      },
    ],
  },
};

export const COMB = {
  scene:
    "A woman is sitting on a trunk at the end of the quay. She sees the comb before she sees you.",
  lines: [
    "I told him any comb would do. I said, it doesn't matter, Tam, get any comb. And he said no, they make the good ones in Ur-Gamesh, and it's only a day.",
  ],
  answers: [
    {
      label: "He asked for you to have it.",
      reply: ["He would. I bet he told somebody to mind the step, and all."],
    },
    {
      label: "It happened on my island.",
      reply: [
        "I know whose island it is. Everybody on this quay knows who you are. I wanted to see if you'd say it.",
      ],
    },
    {
      label: "I'm only delivering it.",
      reply: ["Somebody has to, I suppose. Have you been paid?"],
    },
  ],
};

export const PICNIC = [
  "That Clara of yours has been telling people that it's nice here. I had a whole family turn up on Saturday with a picnic. They asked me where was good to sit.",
  "I told them we were shut, and I got them back on their boat before the priests came down. I stood on that quay till I couldn't see their sail. You want to be careful what you tell people who believe you.",
];

export const SKIFF = [
  "What's this skiff doing here? What do you want for it?",
  "Nothing? You've sailed it all the way here and you're just giving it to me?",
  "\"It's a shit skiff. Whoever did that keel wants locking up. I'll be a month putting that right.\" She already has her hand flat on the hull.",
  "Go on, then. We're all right, you and me. Keep your feet where I can see them.",
];

export const TEMMET = {
  lines: [
    "My cousin Immer's home. They were going to sacrifice him, and the day you burned the temple he came walking down the path, with their ribbon still on him. I'd kept his tea warm. I thought, well, that's that, then.",
    "Only he keeps going back. Every morning he goes and sits on the temple steps, what's left of them. I said, what the fuck are you doing up there? And he said that it's the only time he's ever been picked for anything. I build boats. I don't know what you do with that. What do you do with that?",
  ],
  answers: [
    {
      label: "I'll pick him. There's a berth.",
      picture: {
        path: "outcomes/ur-gamesh/immer.jpg",
        description:
          "Temmet watches from the quay as Immer comes aboard with his bag and a cup of tea.",
      },
      reply: ["Would you? Say it to him like that, then. Don't say that I asked."],
    },
    {
      label: "Go and sit with him.",
      reply: [
        'You sit with Immer on the steps until dark. He shows you where he was standing. Back at the boatyard, Temmet has his tea ready. "Did he say anything? No. Well. He came home for his tea, though."',
      ],
    },
    {
      label: "Give him time.",
      reply: ["That's what everybody says. It's fucking cheap, isn't it, time?"],
    },
  ],
};

export const IMMER =
  "Temmet's cousin Immer has joined the crew. He came aboard with a bag and his tea. Asked him what he was good at. He said nobody had ever asked.";

export const STORES = {
  lines: [
    "You'd like to make up for what you did. People do, after. I don't want money, please, you've got money. I have a houseful of people here, and I've been feeding them on beans and hymns.",
    "I want your food. All of it, down to the last biscuit. I want you to sail home hungry, once, and know whose dinner it is.",
  ],
  answers: [
    {
      label: "Take it all.",
      reply: [
        "Thank you. You may use the front door again. The kitchen door is for people I'm sure of.",
      ],
    },
    {
      label: "I'll send something over.",
      reply: ["Yes. People do say that."],
    },
  ],
};

export const MUSTARD =
  "She's had all our food, but she let us keep the mustard. I've been trying to think what I can make with mustard. It's mustard.";

export const BELET = {
  burned: {
    lines: [
      "Pirrig's back. You took him out past the Gatherers in a barrel, and he came home on the first boat after the fire, standing up in it, telling the oarsmen all about his escape. He tells us every night after supper. There are forty people in there who got a good deal nearer to the altar than he did, and they let him. They've started joining in.",
      "I wanted to ask you something. I kept a temple where nobody ever answered, and I was used to it. It was restful. Now it's full of people thanking the god who sent you to save them. I haven't told them that it started with you kicking over a brazier. Ought I to?",
    ],
    answers: [
      {
        label: "Let them have it.",
        reply: ["Yes. That's what I've been doing. I'd hoped you would say something braver."],
      },
      {
        label: "Tell them it was me.",
        reply: ["Pirrig already does. Nobody can hear him over the hymn."],
      },
      {
        label: "The first one was an accident.",
        reply: [
          "Was it? Oh, I do like that. That's the first thing anybody has told me in this room that I've believed.",
        ],
      },
    ],
  },
  kept: {
    lines: [
      "Shut the door. Now talk to me about the weather, please, loudly, and don't stop until I tell you.",
      "Under the floorboards, somebody is trying very hard to whisper.",
      "That's Pirrig. You carried him out past the Gatherers yourself, in a barrel, and I stood on that beach and cried. He was safe. He had a job gutting fish. Then he heard that the islands belonged to you now, and he thought that meant the sacrifices were over. So he came home. He walked up my path in broad daylight, singing, to tell me the good news.",
      "I got him through that door a minute ahead of the priests. I have had doubts about every god I was ever introduced to, and I had none at all about you. So. There's somebody under the floor. I'm not asking you to help. I'm asking you not to look down.",
    ],
    answers: [
      {
        label: "It's been mild, for the time of year.",
        reply: [
          "It has, hasn't it? Very mild.",
          'From under the floor, quietly for Pirrig: "BIT OF RAIN ON THE SUNDAY."',
        ],
      },
      {
        label: "He could come with me again.",
        reply: [
          "I've asked him. He says that he's done with escaping. It was lovely, but he would like to live at home now. Find me somewhere that a person can shout, and I'll wrap him up myself.",
        ],
      },
      {
        label: "Look down.",
        reply: [
          'There\'s a gap between two boards, with an eye in it. It is very pleased to see you. "HELLO! Sorry. Hello."',
          "Well. Now you know where he is, so you'll have to decide something every morning, like the rest of us. I'm sorry. I did ask you not to.",
        ],
      },
    ],
  },
};

export const NEVER_LEFT = {
  burned:
    "Pirrig came up through the floor on the day of the fire, singing, and he brought two of the boards with him. He tells us about his escape every night after supper. There are forty people in there who got a good deal nearer to the altar than he did, and they let him.",
  kept: [
    "That's Pirrig. He ran away from the altar at Erubat, and I've been hiding him ever since. He was down there when we heard that you'd told the priests to go on with the sacrifices. It was the first time I've known him have nothing to say.",
    "There's somebody under the floor. I'm not asking you to help. I'm asking you not to look down.",
  ],
  answer: {
    label: "He could come with me.",
    reply: [
      "He could have, yes. Ask me again when you've found somewhere that a person can shout.",
    ],
  },
};

export const SECOND: Record<string, { burned: string; kept: string }> = {
  "King Shumeb": {
    burned:
      "I've had a doctor in, to look at my thirds. He says that they've all got the same bad knees. I've started noticing stairs. Nobody tells you how many fucking stairs there are.",
    kept: "I asked the priests who they'd sacrificed this week. I'd never asked before. They brought me the names. There was a baker, and a lad of twenty-two. Tell them to stop bringing me the names.",
  },
  Kubbat: {
    burned:
      "The lake's gone quiet. There was one bubble, on Sunday, and I think that was only gas. I've never said that out loud before.",
    kept: "I asked the lake where my assistant went. It always answers me. This time it went flat as a plate. So now I don't believe anything it ever said, and I've got nineteen years of it written down in the shed.",
  },
  Amat: {
    burned:
      "I've made a beer with plums in. Nobody had to drown in it. I keep waiting to feel proud.",
    kept: "I found a button in the bottom of the vat. I keep them in a jar. I know whose that one is. He did my roof.",
  },
  Ilshu: {
    burned:
      "I have been offering people their receipts back, to keep. They don't seem to want them. One man asked me if I had a receipt for the time he spent waiting. I had to tell him that we don't give that back.",
    kept: "Before they go to the altar I write down their name, and they put their thumbprint to it. Last week one of them corrected my spelling. I have thought about that a good deal.",
  },
  Ennan: {
    burned:
      "You know those eleven people who got off the altar? One of them brought his pan back. I had the refund out and everything, and he said no, could I mend it. Mend it! Thirty years, and nobody's ever fucking asked.",
    kept: "Nobody's written a complaint on my wall for a fortnight. I used to lie awake over that wall. Turns out it was company.",
  },
  Dakku: {
    burned:
      "There's ninety of them living on my mountain now, eating nuts. They've got a committee. I only ever wanted to get away from the town, and it's fucking followed me up the hill.",
    kept: "I found the saw that those two lads were using. It was still stuck halfway through a tree. I finished the cut for them. Then I didn't know what to do, so I folded the trousers.",
  },
};

export const MEMORIES: Record<string, string[]> = {
  Temmet: [
    "The heron's here every morning for his fish now. That's you, that is. You started it. It's costing me a fucking fortune.",
    "I sold that boat we built round the heron, hole and all. She's never leaked. She won't go past a pond, though.",
  ],
  Kubbat: [
    "The lake's spent your forty coins. I don't know what on. There's nothing down there.",
    "The lake's been practising that insult you taught it. We had a school party in.",
  ],
  Amat: [
    "That beer your crew drank was promised to a funeral. They had to do it sober. It was awful. Everybody could remember whose it was.",
    "That man you fished out of my vat comes in every Thursday. He sits beside it now, with a glass. I call that progress.",
  ],
  Ilshu: [
    "You told me that the tablet was a name, so the choir has learned it. They sing it beautifully. I should hate it to be soup.",
    "You told me that the tablet was a recipe, so we made the soup. It was very good. Two people wept, and one heard a voice. I have left the file open.",
  ],
  Ennan: [
    "Mum's spent those thirty coins you gave her. On a pan. From the bloke across the road.",
    "Mum's been round every day since I said sorry to her. Every day. I'd give you thirty coins to take it back.",
  ],
};
