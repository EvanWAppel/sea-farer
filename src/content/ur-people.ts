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
    `I have it here in writing. '${answer}' Your cook told Amat, and Amat told everybody. I have filed it under Reasons. It is a very small drawer.`,
  sat: "I found their saw, those two lads. It was still in the tree. I finished the cut for them. Then I didn't know what to do, so I sat down.",
  immer: "Immer",
};

export const INTRO = {
  scene: "The first evening out. Somebody hands you a plate.",
  lines: [
    "There's fish. I should say, there's going to be fish for a while.",
    "Bernard. I cook. I came with the boat. I did think you knew. You nodded at me on the Monday, and I thought, well, that's me taken on, then, and I've been ever so happy.",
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
      "Can I ask you something? I'm not being funny. There's forty people on that beach who were for the chop, and I've just fed them, and every one of them wanted to know why you did it. I said I'd ask. I said you'd have had a reason.",
      "So what do I tell them?",
    ],
    answers: [
      {
        label: "They tried to kill me.",
        reply: [
          "They did, yes. That was the first temple, though. You did the other eight after lunch.",
        ],
      },
      {
        label: "They were killing people.",
        reply: [
          "That's what I said you'd say. There was one of them asked me why it took you eight islands to mind. I gave her some more stew.",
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
      "Can I ask you something? I'm not being funny. I was buying these, and the woman said was I with you, and I said yes, and she wouldn't take the money. I thought that was nice. Then I saw she wouldn't touch my hand.",
      "We had the doors open, didn't we? They only wanted telling. So why did we let them carry on? I'd just like to know what to say, for the onions.",
    ],
    answers: [
      {
        label: "It's their religion, not mine.",
        reply: [
          "That's true. I don't know that it's his, mind, the fella they've got in there now. He sells brushes.",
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
    "The laundry boat comes alongside. There is nothing of Dakku's in it this time. There's a letter, ironed.",
  lines: [
    "Dear [character name], Everybody is well. Your empire is in the barn because of the damp. We had the flag out on Sunday and a goose got it, but only the corner.",
    "Is it true that you've been to Ur-Gamesh? I've never been past the second buoy. What's it like there? Do they have a beach? Are the people nice? I've told everybody I'm writing, so they're all waiting, and George has put a chair out. Love, Clara. P.S. I looked after your bucket.",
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
      "I read your letter to everybody, and nobody said anything, and then Herschel asked if there'd been a bang. I said I thought it was more of a whoosh. He'd like that in writing.",
      "A man called Ilku came by on Thursday. He was third in the queue, he says, when you did it. He'd like to thank you, only he can't stop looking at the stove. So I've let it go out, and we're having salad. He's in the back room, and he can stay as long as he wants.",
    ],
    [
      "I was so sorry to hear about the fire! I do hope it was nobody's fault. We had a collection for the temples. It came to eleven coins and a hen.",
      "Then a man called Ilku came by on Thursday, and he was from there, so I gave it to him, for the rebuilding. He said he'd been third in the queue. He looked at the money for quite a long time. He's in the back room now. He gave me back the hen.",
    ],
    [
      "Thank you for your letter! I was so glad to hear it was nice there. Now, a man called Ilku came by on Thursday, and he says somebody burned the temples down. I said that must be the other Ur-Gamesh. He said there's only the one.",
      "He told me all of it, and he cried, but he said it was the good kind. And you never said a word! I think that's modest. I've told everybody that you're modest. He's in the back room, having a lie down.",
    ],
  ],
  kept: [
    [
      "Thank you for your letter. I read it to everybody, and then I read it again by myself, in case I'd skipped a line. I expect you had a reason. That's what I told them.",
      "Now, a lady called Temmet came by on Thursday. She's looking for her cousin, who went up to a temple. I had your letter in my apron the whole time she was here. I didn't like to be the one. I gave her some soup, and I've put her in the back room, and I've said that you'll be home soon.",
    ],
    [
      "Thank you for your letter! It sounds lovely and cool, in a temple. Now, a lady called Temmet came by on Thursday. She builds boats. She's looking for her cousin, who went up to a temple and hasn't come home. I said, oh, they have temples, that was in the letter!",
      "She asked what else was in it, so I read it to her. It didn't take long. She asked me to turn it over. I've put her in the back room, and I've said that you'll be home soon, and that you'll know where he is.",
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
      "Temmet stands up when you come in, and sits down again. There are four soup bowls on the sill, washed.",
    lines: [
      "Oh, it's you. Good. That's good, you'll know. She's been fucking lovely, that Clara, she gives me soup and says you'll know. Nobody at home would say it. I asked the priests and they gave me a form. I asked Ilshu, and Ilshu looked in the book, and shut it, and asked after my boats.",
      "His name's Immer. He's twenty-two. He took the small boat, the one with the patch, because I said he could have it if he ran some rope up to the temple for me. So it was me that sent him. I'd just like to know if I should stop keeping his tea.",
    ],
    answers: [
      {
        label: "He's dead. I told them they could go on.",
        reply: [
          "Right.",
          "Well. You said it, anyway. Nine islands and another sea, and you're the first bastard who's fucking said it. I'll go home tomorrow. Don't be on the beach.",
        ],
      },
      {
        label: "I don't know where he is.",
        reply: [
          "No. Well, it's a big place. You'd have noticed the boat, though. I did that patch myself. It looks like a duck. I'll keep his tea on, then.",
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
    scene: "A man is sitting as far from the cold stove as the room allows.",
    lines: [
      "She says it was you. I was third. Do you want to know what you think about, when you're third? You think, well, there's two in front. That's all. I was quite cheerful. Then there was smoke, and the doors were open, and everybody ran, and I haven't seen either of them since.",
      "I never asked them their names. We'd been stood there since breakfast.",
    ],
    answers: [
      {
        label: "Anybody would have thought that.",
        reply: ["Would they? That's all right, then.", "No. It isn't, is it? Thanks, though."],
      },
      {
        label: "I didn't know you were there.",
        reply: [
          "No. You'd had eight of the islands by then. I did wonder if anybody had mentioned it.",
        ],
      },
      {
        label: "What will you do now?",
        reply: [
          "She's got me on beans. I like a row of beans, you know where you are. I always start at the back.",
        ],
      },
    ],
  },
};

export const ON_STEP = [
  "She asked me if you're really in charge over there. I said you're in charge here too, and look how nice it is.",
  "I am glad you told her that. She's gone to buy him some socks.",
  "She says thank you for having her, and she's washed all the bowls. She'd only used the one.",
];

export const OWED = "You owe me a boat. I'm not here about the boat.";

export const DUCK =
  "We'd moved that boat ourselves, to get in at the temple steps. It had a patch on it. We'd all said it looked like a duck.";

export const TEA = [
  "What do you want? I'll sell it to you. I sell to anybody. It's a shop.",
  "Any sign of him? No. I've done him fish, he likes fish.",
  "I've stopped doing his tea. I still put the kettle on, mind. It's how I know it's six.",
];

export const TRUTH = [
  "I know. I've known since the soup. I wanted to see how long you'd fucking let me.",
  "He did like you, you know. He said you had a nice boat.",
];

export const ASKS = {
  Hadda: [
    "Thirty-four years I've sent people down there, and sent the bucket after them, and it's come up clean, and I took that for thanks. And this morning there's a list. Pickles, a comb, a lamp and something to read.",
    "So now I'm lying awake. Has it had hair this whole time? Has it been sat there in the dark? Well, I'm not going down there to ask. You've got a boat. And get it a nice comb.",
  ],
  Temmet: [
    "That's the best boat I've ever built, or it will be. It wants one more plank, and that's the plank. He's been stood on it since Monday. Now, it could be a heron. It looks like a heron. It shits like a heron. But my nan saw Lal-Lal once, and she said he was tall, and grey, and he looked at her as if she owed him a fish.",
    "If it's a bird, I've lost four days to a bird. If it isn't, that's the whole street underwater. Do you want to be the one who shoos a god? Because I fucking don't.",
  ],
  "Sister Belet": [
    "Nobody must know there's a runaway here.",
    'From under the floor: "SHE MEANS ME!"',
    "He got off the altar at Erubat by sneezing. They went to fetch him a cloth. He's been down there for nine days, and he has told the baker, the baker's wife, and two priests who had come about the roof. I said it was the drains. He isn't stupid. He's just so pleased.",
    "I've had a great many people through that floor, and he's the first I've been fond of. I'd be obliged if you'd take the runaway somewhere you can't hear the runaway.",
  ],
} as const;

export const FORCE: Record<string, string[]> = {
  Hadda: [
    "Come in, then. I can't stop you, we've established that. Mind the rope, I had to tie it left-handed. Your big lad stood on the other one. He said sorry, which I thought was nice of him. You didn't say anything. You were looking at the view.",
    "Thirty-four years I've kept this well. People have been brought here to die, and not one of them ever knocked me down on the way past. And all it wanted was some pickles, a comb, a lamp and something to read. You had a boat. You could have got it a comb.",
    "It still sends the list up. Same four things, every morning. I haven't told it about you.",
  ],
  Temmet: [
    "You put your foot through it. Nineteen weeks, that boat, and you used it as a step. The heron got out of the way, you'll notice. The heron had the manners.",
    "I'll tar your hull. I'll take your money. I'm not daft, you've got guns. But I liked you, you prick. When you came in, I thought, there's somebody who looks after a boat.",
  ],
  "Sister Belet": [
    "I've swept up, mostly. You came in here with a crew of armed men to take an empty room. I did tell you there was nobody here. I tell everybody that. You're the first who didn't care whether it was true.",
    "There was somebody, as it happens. Pirrig was under the floor, just where you're standing, and he didn't make a sound. You've never met Pirrig. I'd like you to ask somebody what it takes to make Pirrig quiet.",
  ],
  Kubbat: ["It says no hard feelings. I'd like it known that there are some on this side."],
  Amat: [
    "I've nine fingers that work, and I've still washed you a cup. Don't say I never do anything for you.",
  ],
  Ilshu: [
    "You broke the lintel, two shelves and my wrist. I have made out the receipt left-handed. I apologise for the writing.",
  ],
  Ennan: [
    "You put my head through the worst pan in the shop. Went straight in. I've had to mark it up as a hat.",
  ],
  Dakku: [
    "You hit me with a chair. Where I'm from it would have been antlers. I didn't mind the hitting. I minded it being furniture.",
  ],
};

/** The full account is given once. Keep their own words as the greeting afterwards. */
export const GRUDGE: Record<string, string> = {
  Hadda: "Come in, then. I can't stop you, we've established that.",
  Temmet: "You put your foot through it. Nineteen weeks, that boat, and you used it as a step.",
  "Sister Belet": "You came in here with a crew of armed men to take an empty room.",
};

export const BOUGHT: Record<string, string> = {
  Hadda:
    "So it's yours. It says here I get to keep the rope. You never asked about the list, did you? There's a list in the bucket. It's all right. I'll see to it myself.",
  Temmet:
    "You've bought the place, then. With him still on it. Have you told the heron? I'd tell the heron.",
  "Sister Belet":
    "It's a generous price for an empty room. I did think that you might ask what you were buying. You needn't stand so still. He's under your left foot.",
  Kubbat: "It says you paid too much. It's thrilled. It gets a third.",
  Amat: "All that money, and you never asked if the beer was any good. It's a bit thin. I'd have told you.",
  Ilshu:
    "Paid in full. I have been through it four times. I was hoping you'd owe us something, so that you would have to come back.",
  Ennan: "You paid what I asked. Nobody pays what I ask. I've felt sick ever since.",
  Dakku: "You bought the mountain. I went up and told it. It wanted to know who'd been selling.",
};

export const ROPE = {
  lines: [
    "Well, look at you. Pickles, comb, lamp, something to read. You did know how, then.",
    "I can't haul it, though, can I, with this hand. Your big lad could. He's been back twice on his own, did you know that? He brought me a chair. So that's what it costs. He stays, for good, and he works the rope. And you sail one short, and think of me whenever something needs lifting.",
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
      "It's sent a note up. It isn't a list this time. It says, 'Quiet lately.'",
      "Thirty-four years I've stood at the top of this, and I never once shouted hello. I didn't want to hear anybody shout back. Well, there's nobody been put down there since your fire. I'm going down. I'm only going to say hello. And I want you on the rope, not one of your lads. You.",
    ],
    answers: [
      {
        label: "Hold the rope.",
        reply: [
          'She weighs less than she should. When she comes up, somebody has combed her hair. "It\'s very clean down there," she says. She puts the kettle on. She sends the bucket back down with a cup in it.',
        ],
      },
      {
        label: "Stay up here.",
        reply: [
          "All those people I told it was fine down there, and you'd have me stay up here.",
          "No. I'll write back. I'll put a pencil in.",
        ],
      },
    ],
  },
  kept: {
    scene: "There is a comb on the shelf, with the paper still on it.",
    lines: [
      "I asked him his name, that tinker. I'd never asked any of them, and I won't do it again. Tam. He'd mended my bucket while he was waiting. He had that comb in his pocket, brand new, and he said could I see that it got to his wife. Then he said mind the step. To me. And he went down.",
      "I can't send it after him. I've sent it a comb. It was ever so pleased. She'll be on a quay somewhere, they always are. Take it, would you? I can't have it in the house.",
    ],
    answers: [
      {
        label: "Take the comb.",
        reply: ["Thank you. Wide teeth, she wanted. He told me twice."],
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
    "I told him any comb. I said it doesn't matter, Tam, get any comb. And he said no, they make the good ones over there, it's only a day.",
  ],
  answers: [
    {
      label: "He asked for you to have it.",
      reply: ["He would. I bet he said mind the step, and all."],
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
  "That Clara of yours has been telling people it's nice here. I had a family turn up on Saturday. They'd brought a picnic. They asked me where was good to sit.",
  "I told them we were shut. I stood on that quay till I couldn't see their sail. You want to be careful what you tell people who believe you.",
];

export const SKIFF = [
  "What's this? What do you want for it?",
  "Nothing? You've sailed it here and you're just leaving it?",
  "\"It's a shit skiff. Whoever did that keel wants locking up. I'll be a month putting that right.\" She already has her hand flat on the hull.",
  "Go on, then. We're all right. Keep your feet where I can see them.",
];

export const TEMMET = {
  lines: [
    "Immer's home. My cousin. He'd taken a boat up to the temple, and the day you burned it he came walking down the path with a ribbon on. I'd kept his tea. I thought, well, that's that, then.",
    "Only he goes back. Every morning he goes and sits on the steps, what's left of them. I said, what the fuck are you doing up there? And he said it's the only time he's ever been picked for anything. I build boats. I don't know what you do with that. What do you do with that?",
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
        'You sit there until dark. He shows you where he was standing. "Did he say anything? No. Well. He came home for his tea, though."',
      ],
    },
    {
      label: "Give him time.",
      reply: ["That's what everybody says. It's fucking cheap, isn't it, time?"],
    },
  ],
};

export const IMMER =
  "Immer came aboard with a bag and his tea. Asked him what he was good at. He said nobody had ever got that far.";

export const STORES = {
  lines: [
    "You'd like to do something for me. People do, after. Not money, please, you've got money. I have a houseful, and I've been feeding them on beans and hymns.",
    "I want your stores. All of them, down to the biscuit. I want you to go home hungry, once, and know whose dinner it is.",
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
  "She let us keep the mustard. I've been thinking what I can do with mustard. It's mustard.";

export const BELET = {
  burned: {
    lines: [
      "He's back. You took Pirrig out past the Gatherers in a barrel, and he came home on the first boat after the fire, standing up in it, telling the oars. He does it for us every night after supper. There are forty people in there who got a good deal nearer to the altar than he did, and they let him. They've started joining in.",
      "I wanted to ask you something. I kept a temple where nobody ever answered, and I was used to it. It was restful. Now it's full of people thanking the god who sent you. I haven't told them that it started with your foot. Ought I to?",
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
      "Shut the door. Now talk to me about the weather, please, and loudly, for as long as you can think of anything to say about it.",
      "Under the floorboards, somebody is trying very hard to whisper.",
      "That's Pirrig. You carried him out past the Gatherers yourself, in a barrel, and I stood on that beach and cried. He was safe. He had a job gutting fish. Then he heard that the islands had a new owner, and he heard that it was you, and he thought that meant it was over. So he came home. He walked up my path in broad daylight, singing, to tell me the good news.",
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
          "I've asked him. He says that he's done escaping, and it was lovely, and he would like to live at home now. Find me somewhere that a person can shout, and I'll wrap him up myself.",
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
    "He came up through the floor on the day of the fire, singing, and brought two of the boards with him. He tells the story every night after supper. There are forty people in there who got a good deal nearer to the altar than he did, and they let him.",
  kept: [
    "That's Pirrig. He was under there when you came, and he was under there when they asked you, and you said that they could go on. He heard you say it. It was the first time I've known him have nothing to add.",
    "There's somebody under the floor. I'm not asking you to help. I'm asking you not to look down.",
  ],
  answer: {
    label: "He could come with me.",
    reply: ["He could have, yes. Ask me when there's somewhere that a person can shout."],
  },
};

export const SECOND: Record<string, { burned: string; kept: string }> = {
  "King Shumeb": {
    burned:
      "A doctor's been. He says all three thirds of me have got the same knee. I've started noticing stairs. Nobody tells you how many fucking stairs there are.",
    kept: "I asked the priests for the names this week. I'd never asked. There was a baker on it, and a lad of twenty-two. Tell them to stop bringing me the names.",
  },
  Kubbat: {
    burned:
      "It's gone quiet. One bubble, on Sunday, and I think that was only gas. I've never said that out loud before.",
    kept: "I asked it where my assistant went. It always answers. It went flat as a plate. So now I don't believe it, and I've nineteen years of its letters in the shed.",
  },
  Amat: {
    burned: "I've made one with plums in. Nobody had to die of it. I keep waiting to feel proud.",
    kept: "There was a button in the filter. I keep them in a jar. I know whose that one is. He did my roof.",
  },
  Ilshu: {
    burned:
      "I have been giving people back their receipts. They don't seem to want them. One man asked me if there was one for the time in between.",
    kept: "I write the name, and they put their thumb to it. Last week one of them corrected my spelling. I have thought about that a good deal.",
  },
  Ennan: {
    burned:
      "One of the eleven brought his pan back. I had the money out and everything, and he said no, could I mend it. Mend it! Thirty years, and nobody's ever fucking asked.",
    kept: "Nobody's written on the wall for a fortnight. I used to lie awake over that wall. Turns out it was company.",
  },
  Dakku: {
    burned:
      "There's ninety of them up there now, living on nuts. They've got a committee. I ran away from a town once, and it's fucking followed me up the hill.",
    kept: "I found their saw, those two lads. It was still in the tree. I finished the cut for them. Then I didn't know what to do, so I folded the trousers.",
  },
};

export const MEMORIES: Record<string, string[]> = {
  Temmet: [
    "He's here every morning for his fish now. That's you, that is. It's costing me a fucking fortune.",
    "I sold that boat, with the hole in. She's never leaked. She won't go past a pond, though.",
  ],
  Kubbat: [
    "It's spent your forty coins. I don't know what on. There's nothing down there.",
    "It's been practising that word you taught it. There was a school party.",
  ],
  Amat: [
    "Your lot drank a vat meant for a funeral. It went very well. Nobody could remember whose.",
    "He's in every Thursday. He sits beside the vat now. I call that progress.",
  ],
  Ilshu: [
    "The choir has learned the name you chose. They sing it beautifully. I should hate it to be soup.",
    "We made the soup. It was very good. Two people wept, and one heard a voice. I have left the file open.",
  ],
  Ennan: [
    "Mum's spent your thirty coins. On a pan. From the bloke across the road.",
    "She's been round every day since I said sorry. Every day. I'd give you thirty coins to have it back.",
  ],
};
