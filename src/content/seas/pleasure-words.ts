import { spoken } from "../dialogue";
export const SEA = "Pleasure",
  TENDER = "Tender";
export const rules = {
  jarDays: 3,
  meetingDays: 6 / 24,
  week: 7,
  homeDays: 14,
  postDays: 3,
  costDays: 1,
  tilt: 1,
  chairSight: 1.15,
  chairWork: 0.97,
  tired: 0.85,
  patch: 8,
  nuisanceDays: 0.1,
  rounds: 3,
  pinDamage: 7,
  pinReach: 23,
  pinGap: 84,
  rowLength: 6,
  rows: [
    { x: -820, y: -610 },
    { x: 480, y: 700 },
  ],
  buoy: { x: 560, y: -480 },
  earshot: 340,
};
export const sources = {
  kept: "Ur-Gamesh",
  goat: "The Small Hours",
  organized: "Kopekiya",
  cork: "The Place It Breathes Out",
  ride: "The Bleeding Edge",
  poured: "Mai Tai Town",
};
export const labels = {
  bernard: "Bernard",
  said: spoken,
  fingerUp: "He has one finger up.",
  skepticName: "Skeptic",
  well: "Tell Ushmu",
  saucer: "Mr. Hobday puts the money in the saucer.",
  fitted: "Brother Stump fits the chair at the helm.",
  hall: "The front hall",
  stairs: "The back stairs",
  dame: "Dame Agony",
  twinge: "Twinge",
  order: "The Order",
  hobday: "Mr. Hobday",
  josette: "Josette",
  chafe: "Mr. Chafe",
  clara: "Clara",
  open: "Open the jar",
  leave: "Leave it",
  carpenter: "The carpenter opens it.",
  man: "The carpenter",
  you: "You",
  thanks: "Thank you.",
  what: "For *what?*",
  again: "Look round",
  plug: "Pull the plug",
  dry: "At the bottom of the bath.",
  squelch: "Squelch.",
  skeptic: "It's a wet sock.",
  book: "The visitors' book",
  ask: "Talk to Dame Agony",
  wants: "What does the Order want?",
  shoe: "Do they hurt you?",
  treat: "Isn't that a treat, then?",
  who: "Who is Twinge?",
  buy: "Can I buy Tender?",
  likes: "Do you like it here?",
  came: "Why did you come?",
  name: "What's your real name?",
  letter: "Read the letter",
  arm: "About your arm",
  sign: "Write to Clara",
  refuse: "No",
  sling: "Dame Agony looks at the sling.",
  homeSling: "Twinge goes home with the sling on.",
  againMonday: "They hold one every Monday.",
  actions: "There is a list of actions on the wall, and your name is on it.",
  sorry: "We're sorry about the meeting.",
  hear: "Can they hear?",
  lesson: "Learn to apologize",
  chair: "A level chair in the sun.",
  rain: "Mr. Chafe comes with her to carry her bag. He hangs out the whole of Arcadia's washing at four in the morning, without being asked, and it's raining. Everybody tells him how kind he is. He has to go and sit down.",
  take: "Take Josette to Tender",
  knee: "She told them about her knee.",

  visit: "Josette sits with them.",
  home: "Josette is home.",
  next: "Go on",
  returned: "The carpenter is back aboard.",
  table: "The carpenter is at the long table with a napkin on.",
  stopped: "They stand like statues where they were, in the middle of the gesture.",
  apology: "Apologize · One day",
  apologized: "For the rest of the day the crew don't know where to look.",
  black:
    "A black boat draws alongside. They patch the hull, and use the good tablecloth. They sort the hold by how things feel.",
  headwind: "The Headwind. It's rather proud of itself.",
  pin: "Pins and Needles.",
  buoy: "The bell buoy. The crew is tired.",
  thank: "Thank you for waiting until we'd had our tea.",
  perk: "Many Thanks",
};

export const story = {
  sceneTitle: "The pleasure is mine",
  scene: "A huge black house with one very small, very hard bench outside it",
  jar: "There is a pickle jar aboard that nobody can open. Each end says OPEN OTHER END.",
  quay: "The Order is waiting on the quay with the jar.",
  bernard:
    "I didn't buy that. It was in with the onions. I've had a go, and the big lad's had a go, and we've run it under the tap. It says to open the other end. I did, and that says to open the other end.",
  arrival: [
    "A bell tolls, and there are tall, solemn people in creaking black leather standing on the deck.",
    "You opened it. / It was stuck. / Which of you wishes to suffer?",
    'The carpenter thinks that they said "supper", and puts his hand up. They take him.',
    "Is it far? Only I've not eaten since noon. What is it, d'you know? Is it a pie?",
    "He's *eager*.",
    "One pickle. It is the best that anybody aboard has ever had, and there is only one.",
  ],
  first:
    "Welcome to Tender. Wipe your feet. You'll find that it does no good. I am Dame Agony, and this is the Order, and there is no suffering on the disc so fine that we have not had it done to us twice and written it down. People come to us as they are, and they leave with a limp, or a cough, or a very slight doubt. Your man is at the table. You may have him when he's finished. He won't be finished.",
  greeting: "You came back. They do. Sit there. No, the *bad* one.",
  wants:
    "To hurt people beautifully. Anybody can drop a brick on a foot. I want a man to go home, and be perfectly happy, and then at four in the morning remember something that he said at a wedding.",
  shoe: "Oh, constantly. I've a stone in this shoe that I've had since I was nineteen. I wouldn't be without it. It was a present.",
  treat: "It is an *agony*. ...It's a lovely one. Is there something that you wanted?",
  twinge:
    "Our newest. Eleven months. I have great hopes of her. She has the best wince that I have ever seen, and she does it without being asked.",
  buy: "For how much? No, that would be quite fair. I couldn't possibly.",
  finger:
    "Mr. Chafe has been standing there since breakfast with one finger up. I've spoken to him twice. I thought at first that he was being *subtle*.",
  quiet:
    "It's very quiet, isn't it? I keep listening for the chairs. I don't know what you've done to my house. I do know that I've laid thirty-six places tonight, out of habit, and I'm not enjoying it nearly as much as I should.",
  praise: {
    cork: "Something very large had been trying to say a word for longer than there have been people, and you put a lighthouse in its mouth. What was the word? You don't *know?* Oh, that's good. Oh, that's the best part.",
    list: "Eight people stopped here to ask the way, in a black and gold boat. They were charming. They told us that you had sat at their table, and been given pudding, and said a *name*. We have been at this for two hundred years, and not one of us has ever thought of simply telling somebody where a person lives. I had to sit down. Would you sign the book?",
    kept: "We had a priest here, on the rack. He talked about you the whole time. They offered you the last island, and all you had to do was say that it could go on. And you didn't shout, or have anybody whipped. You said *yes*, and then, I'm told, you asked about the bitumen. Brother Stump wept. The restraint of it.",
    force:
      "A man came through with the trade boats, and he'd met somebody with a bandage. They'd been asked for their island, and then they'd been knocked down for it. He said that you hadn't even looked *cross*. I've had that put up over the stairs.",
    goat: "It is still the night before the festival there. Everybody there goes to bed thinking that it'll be tomorrow, because of you, and it never is. I have been trying for a *nearly* like that my whole fucking life, and all I've got is the bath.",
    organized:
      "You sent a cold town its permission to be warm, and you dated it for spring. Miss Tepid has it copied out over her bed.",
    ride: "You could have put up a rail. Everybody said so. And you looked at it, and you thought, no, let them choose. They thank you as they go over. I had a niece of somebody's tell me. I only want to shake your hand.",
    poured:
      "She made it perfect, and you poured it out in front of her and said that it *needed something*. Did you say what? You *didn't?*",
    none: "I asked about you. I asked everybody who came through. And all that they could tell me was that you'd been nice, and that you'd fetched somebody a comb. I'm so sorry. It must be very hard, with a boat that size. We do run a class.",
  },
  answers: [
    {
      label: "It wasn't like that.",
      reply: ["No. It never is. That's the part that *lasts*."],
    },
    {
      label: "Thank you.",
      reply: ["Don't thank me. It's vulgar. You were the one who did it."],
    },
    {
      label: "I don't want to be in your book.",
      reply: ["You're already in it, dear. I left you half a page."],
    },
  ],
  book: 'The visitors\' book. Everybody in the house has a page. Nearly all of them begin, in their own writing, "Nowhere else would have me." Next to each, in hers, "Room made." / Thirty-four pages say "Room made". Twinge\'s own line on hers is "I wondered what it was like."',
  ow: "Ow. Sorry.",
  towel:
    "Towel? They're a bit damp. They're meant to be a bit damp. Sorry. Is it nice out? I don't get down to the door much, it's all those stairs, and he's done something to one of them.",
  thanks: "\"That's all right.\" She waits, in case there's anything else.",
  likes:
    "Oh, yes. They're ever so attentive. / Can you keep your voice down? It's only that if I said I didn't, they'd be so pleased for me. Dame Agony would cry. They'd have a *party*.",
  came: "Nothing had ever hurt. I'm from Arcadia, and it's lovely there, you know it is. I was twenty-six, and the worst thing that had ever happened to me was a goose. Everybody else had something. People off the boats, they'd look at the sea a certain way, and I'd think, I haven't got one of those. And there was this jar, at the back of Mother's shelf. / So I've got one now. I've got *lots*. It turns out that you don't look at the sea in any kind of way. You just want to go and sit down.",
  name: "Josette. They gave me Twinge. I had hoped for Pang, but there was somebody before me.",
  letter:
    "Dear Clara, It is lovely here. The house is very big and there is always something going on. The food is nearly ready. I have made some friends, and one of them gets up at four just to do the socks! I have a bit of a knee. Please tell Mother that I am eating. Love, Josette. P.S. Don't open any jars.",
  stairs: [
    {
      label: "Is any of that true?",
      reply: [
        "All of it. That's how you do it. I read it over very carefully. There's not one lie in there, and she'll think that I'm having a wonderful time.",
      ],
    },
    {
      label: "Clara would want to know.",
      reply: [
        "She'd come and get me. She *would*. She'd get in that little boat, with a cake. So no. You don't tell Clara things like that.",
      ],
    },
    {
      label: "I could take you home.",
      reply: [
        "Could you? And say what? That I went out to find out what was wrong with everybody, and it *hurt?*",
      ],
    },
  ],
  nice: "She wrote to me that you'd been to some awful-sounding places, and they'd all been nice. I thought, oh. It's not only me, then.",
  fire: '"Left a bit!"\n"Again!"\n"Oh, the *windows!*"',
  surrender:
    "You have knocked down the east wing. There was a draught in there that took me nine years. I have nothing left to teach you. Take it. Take all of it. Would you do the kitchen?",
  hole: "We've left the hole. We have our tea in front of it.",
  sling: "I was on the stairs. You weren't to know. They've all been in to tell me how lucky I am.",
  write:
    "I had to stop in the middle of my letter, because I can't hold the pen. So you write it. Put that it was you, and that I was on the stairs, and that it's my good arm. You don't have to say sorry. Just put what happened, and sign it, and send it to Clara.",
  written:
    "Read it to me. ...No, that's right. That's what happened. Thank you. You can carry the towels down, if you're going that way.",
  refused: "No. I know. It's horrible, isn't it, when you have to actually *put* it?",
  clara:
    "Thank you for telling me about Josette's arm. I read it to everybody, and then I wished that I hadn't. I have said that it must have been an accident. You didn't say that it was, so I expect you forgot. Your bucket is quite safe. Love, Clara.",
  meeting: [
    "The others are wheeled in for it, so that there are enough people.",
    "Everybody stands up, so that it'll be quick.",
    '"Stands up. And when may they sit down?"\n"When it\'s finished."\n"And when is it finished?"\nShe has begun to write this down.',
    "Yesterday I suffered a splinter. Today I am going to suffer the same splinter. There is nothing in my way.",
    "Yesterday I was blocked by Geoffrey.",
    '"Could we take that one *outside* the meeting?" (There is a long silence. Somebody moans with admiration.)',
    "In the second hour somebody fetches chairs. They are Brother Stump's.",
    "We appear to have moved on to what a splinter *is*.",
    "How big would you say that it was? In *shirts?*",
    "Two hundred years. The rack. The sock. Four hundred pages on *draughts*. And you walk in here off a boat, and you ask how everybody's *getting on*.",
    "Same time on Monday?",
  ],
  log: "Six hours. Nobody was hurt. Nobody was anything. I've an action to take away, and I don't know what it is.",
  stopped: [
    "You took them in. All of them, when nowhere else would. Thank you.",
    '"That was *not* kindness. They were cold, and they were on my step, and there were a great many rooms. I gave them the worst fucking beds in the house. I have never in my life..." She has her hand out for the player to shake. She was very well brought up. "The pleasure," she says, and looks at the hand, "is m—"',
    "You can hear a tap somewhere. It was always dripping. It was supposed to be annoying.",
    "She goes round and shuts a window, so that Miss Tepid isn't in the draught, and then she opens it again. \"She'd want it open,\" she says. \"Sorry. I don't know what she'd want.\"",
  ],
  told: [
    "He uses the good water. She warms the bath with her elbow. They all moved up. You've been kind to people. All of you, for years.",
    "How *dare* you? Out of my house. We are the most dreaded people in the deep. Ask anybody! Ask... Twinge! Come down here, dear. Eleven months she's been with us. Tell this person what you've been through. Tell them if anybody in this house has been *kind* to you.",
    "You've all been ever so nice. / Only it hurts. It's always hurt. I don't like it. I never have. I thought that it would be rude to say.",
    "You don't *like* it? / You said 'ow'. You said it every day. I wrote it down, I thought that it was *style*. Oh, God. We did it. We really hurt somebody. Two hundred years I've wanted to, and it's you, and you carried the fucking *towels*. / I feel sick. I don't... no. It isn't the nice kind. Somebody get that girl a chair. A level one. *Haven't we got a level one?*",
    "I've done eleven.",
    "—ine. What? Why's there a coat on me?",
    '"—rs." All thirty-one of them. They ask who had the soup.',
  ] as const,
  hobday:
    "Is this the right house? I'd booked. Two weeks, full suffering, no lunch. I've rung the bell. There's a gentleman in there with his finger up, and I've been standing in front of him for half an hour, because I thought that he was about to *say* something. ...I must say, it's very good.",
  dust: "Morning. I've done the dusting. I do them top to bottom, or it gets in their collars.",
  hear: "I couldn't tell you. I say good morning, just in case. I turned Dame Agony round to face the sea, and then I thought, was that kind? Because if it was, she'd hate it. So I've put the stone back in her shoe.",
  lesson: [
    {
      label: "I'm sorry if anybody was hurt.",
      reply: ["'If.' Go outside and come in again."],
    },
    {
      label: "I'm sorry, but I needed the island.",
      reply: [
        "You were doing so well, and then you opened your mouth and a *but* came out. Again.",
      ],
    },
    {
      label: "I'm sorry.",
      reply: ["For *what?*"],
    },
    {
      label: "I'm sorry that I did it. I didn't have to, and it hurt you.",
      reply: [
        "There. Don't add anything. Don't look at them as if it's their turn. Stand there, and let it be quiet, for as long as they want. ...Isn't that *horrible?* I've never felt anything like it. And it does *them* good. Why did nobody fucking tell me?",
      ],
    },
  ] as const,
  dark: "Dark and very quiet, with somebody in every room. There's a coat on Mr. Chafe.",
  light: "The lights are on. All the chairs are level, and nobody can get used to it.",
  patient: "Dame Agony has had one of its patients to stay.",
  air: "She said that there was a woman there who made a guest *pay for the air*. I had to have it repeated. I thought that I'd feel envious.",
  glove:
    "She still has her hand out. Somebody has shaken it so often that the glove has gone shiny.",
  well: "I went to see a woman with a well. You'd had her knocked down beside it. I took her some soup. It was *hot*. She asked what I wanted for it, and I said nothing, and she looked at me as if I had a knife. I've never had a look like that, not in two hundred years of trying, and I hated it. I'm going back on Thursday. She's low on rope.",
  roof: "I went to see a man whose roof wanted doing. I took him some soup. It was hot. He asked what I wanted for it, and I said nothing, and he looked at me as if I had a knife. I've never had a look like that, not in two hundred years of trying, and I hated it. I'm going back on Thursday. He's low on slates.",
  visitors:
    "I should have gone home on the fourteenth. I've written to say that I've been kept. I've been reading them the visitors' book of an evening. Yesterday I got to the page where everybody came, and I read out 'Room made', thirty-four times, and I looked up, and I'd have sworn that they were all a bit *closer*. It'll be the damp. It moves the floor.",
  refund:
    "He comes for his fortnight, is given a hot bath and a good chair, and asks for his money back.",
  coat: "He still has a coat on. It isn't the same coat.",
  dry: "I do people's socks now. *Dry.* I get up at four, and I warm them on the pipe. A man in Kopekiya cried. I said what's wrong, does it pinch? He said no. I had to go outside. I don't think I'm strong enough for this work.",
  mother:
    "I told Mother. All of it, the stairs, the lot. It took the whole of a Sunday. She said, 'I know, love. You wrote that the food was *nearly* ready.' / I do wonder about them. I thought I might go back and sit with them. Not to let them out. I just don't like to think of nobody being there who knows their names.",
  bell: "I've got a bell. If something hurts I ring it, and they all come running and write it down. I rang it on Tuesday and it was only a letter from home. I'd got something in my eye. Do you know how long it takes, to be comforted by thirty-four people? I'd like a *lock*. Could you get me a lock?",
};
export const pictures = {
  sock: {
    path: "outcomes/pleasure/coat.jpg",
    description: "A red coat hangs from Mr. Chafe's raised finger.",
  },
  bath: {
    path: "outcomes/pleasure/bath.jpg",
    description: "Miss Tepid stares at the drop of water hanging from her elbow.",
  },
  table: {
    path: "outcomes/pleasure/table.jpg",
    description: "Brother Stump and the whole table have stopped with their mouths open.",
  },
  letter: {
    path: "outcomes/pleasure/letter.jpg",
    description:
      "Twinge sits on the stairs with her arm in a sling as you read the letter back to her.",
  },
  stopped: {
    path: "outcomes/pleasure/quiet.jpg",
    description: "Dame Agony stands in the dark hall with her hand still out for you to shake.",
  },
  told: {
    path: "outcomes/pleasure/call.jpg",
    description: "Dame Agony calls up the stairs to Twinge, who looks down over a pile of towels.",
  },
};

export const rooms = {
  sock: {
    name: "The sock room",
    person: "Mr. Chafe",
    first: [
      "Left foot, please. Don't look at it. There. It isn't *soaking*, you'll notice. Anybody can soak a sock. You'll forget about it, that's the art of it, and then you'll stand up.",
    ],
    greeting: "Is it dry? It's not dry, is it? It's never going to be dry.",
    stopped: [
      "Eleven years I have wetted that sock. I get up at four to do it. I use the good water, because the other sort gives people a rash, and nobody has ever once... You're *thanking* me? Well. The pleasure is m—",
      "He has one finger up. By the evening somebody has hung a coat on it.",
    ],
    wrong: "You're too kind. I'll do the right one tomorrow.",
    torment: "For the sock.",
    notices: [
      ["The clock", "An alarm clock set for four.", "For getting up at four."],
      [
        "The barrels",
        "Two barrels of water, one of them marked GOOD.",
        "For the good water.",
        true,
      ],
      ["The heel", "A darned heel.", "For the darning."],
    ],
  },
  bath: {
    name: "The bath",
    person: "Miss Tepid",
    first: [
      "In you get. It was hot an hour ago. That's what I want you to think about. Somebody could have had a *lovely* bath in that. Is it nearly right? Say that it's nearly right.",
    ],
    greeting: "I've just let yours go off. You should have been here at ten.",
    stopped: [
      "It does get sore. I go round with it every five minutes, or you'd freeze, and then you'd get *out*, and then where would we be? And there's never any left for mine, so mine's got ice on, and I lie there, and I think about you being almost comfortable. Nobody has ever asked about my elbow. I don't know what to say. Well, I do. The pleasure is m—",
    ],
    wrong: "Oh, was it dreadful? Was it really? I can take the plug out *slowly*.",
    torment: "For the bath.",
    notices: [
      ["The elbow", "One elbow, red and chapped.", "For testing the water.", true],
      ["Behind the screen", "A second bath behind a screen, with ice on it.", "For the ice."],
    ],
  },
  table: {
    name: "The long table",
    person: "Brother Stump",
    first: [
      "Do sit. You'll find that it goes this way. And then, when you've got used to that, it goes *this* way. I did that one myself. An eighth of an inch. It's taken some people years to find out which leg.",
      "The carpenter, with his mouth full of bread. It's the back left. They're *all* the back left. I don't like to say anything, they've been ever so good to me, but whoever's making these wants his fucking saw taking off him.",
      "Brother Stump. Eleven of them, level, every night. *Level.* I lie there and I think, who would do that to a person? It's masterly.",
    ],
    greeting:
      "Eleven of them, level, every night. *Level.* I lie there and I think, who would do that to a person? It's masterly.",
    stopped: [
      "You weren't meant to see that. It's only for the ones with backs. I keep a list, so that I don't have to ask, because they hate to be asked. And they all budged up by themselves, this lot. I never said a word to them. It's a terrible thing to walk into a room, and there's nowhere to sit. Well. On behalf of the table...",
      "The pleasure is ou—",
      "The carpenter catches the soup. Anybody having that soup?",
    ],
    wrong: "I do them by hand. You can't get that wobble with a machine.",
    torment: "For the wobble.",
    notices: [
      ["The saw", "A saw.", "For the saw."],
      ["The table", "Thirty people who have all shuffled down.", "For moving up.", true],
      ["The paper", "A fold of paper in his sleeve with names on it.", "For the paper.", true],
    ],
  },
} as const;
export const dameFace = {
  name: labels.dame,
  portrait: "contacts/pleasure/agony.jpg",
  description: "Dame Agony holds the visitors' book on the quay below the black house.",
};
export const hobdayFace = {
  name: labels.hobday,
  portrait: "contacts/pleasure/hobday.jpg",
  description: "Mr. Hobday waits by the bell with his little case and a feather duster.",
};
const faces = [
  dameFace,
  hobdayFace,
  {
    name: labels.order,
    portrait: "contacts/pleasure/order.jpg",
    description: "The Order in black leather coats behind a single pickle in a jar.",
  },
  {
    name: labels.man,
    portrait: "contacts/pleasure/carpenter.jpg",
    description: "The carpenter grins over his soup with a napkin tucked under his chin.",
  },
  {
    name: rooms.sock.person,
    portrait: "contacts/pleasure/chafe.jpg",
    description: "Mr. Chafe holds a dripping sock over two barrels of water.",
  },
  {
    name: rooms.bath.person,
    portrait: "contacts/pleasure/tepid.jpg",
    description: "Miss Tepid tests the bath with a red, chapped elbow.",
  },
  {
    name: rooms.table.person,
    portrait: "contacts/pleasure/stump.jpg",
    description: "Brother Stump has a folded slip of paper in his cuff at the long table.",
  },
  {
    name: labels.twinge,
    portrait: "contacts/pleasure/twinge.jpg",
    description: "Twinge carries towels past her writing paper on the back stairs.",
  },
  {
    name: labels.josette,
    portrait: "contacts/pleasure/josette.jpg",
    description: "Josette sits in the sun under the vines at home in Arcadia.",
  },
];

export function pleasureFace(name: string, hurt = false, together = false) {
  if (together && name === rooms.table.person)
    return {
      name,
      portrait: "contacts/pleasure/table.jpg",
      description: "Brother Stump sits beside the carpenter, whose cheeks are full of bread.",
    };
  if (hurt && name === labels.twinge)
    return {
      name,
      portrait: "contacts/pleasure/twinge-sling.jpg",
      description: "Twinge wears a sling. Her towels and letter rest on the stairs.",
    };
  if (hurt && name === labels.josette)
    return {
      name,
      portrait: "contacts/pleasure/josette-sling.jpg",
      description: "Josette sits in the sun at home with her arm in a sling.",
    };
  return faces.find((face) => face.name === name);
}

export const people = {
  stopped: {
    why: {
      speaker: "Twinge",
      lines: [
        "You could have just told them, you know. They'd have been horrible about it, but you could have. Why did you do it like that?",
      ],
      answers: [
        {
          label: "They took my carpenter.",
          reply: ["He says he's had a lovely time."],
        },
        {
          label: "They'd never have stopped by themselves.",
          reply: [
            "No. They wouldn't. I don't suppose that anybody ever asked them to, though. I never did.",
          ],
        },
        {
          label: "I wanted to see if it would work.",
          reply: ["Oh. / That's what Mr. Chafe used to say."],
        },
      ],
    },
    letter: {
      lines: [
        "Dear [character name], Everybody is well. Josette's mother has asked me to ask you something, because you've been out that way. Josette went off last year to stay with some people who have a big house, and she says that it's lovely. She has said it eleven times now. She's used the same word every time. I said that if anybody would know, you would. What's it like there? Love, Clara.",
      ],
      answers: [
        {
          label: "Straight",
          reply: ["It hurt her, and she didn't want you to know. She's on her way home."],
        },
        {
          label: "Leaving something out",
          reply: ["It's a big house. She's coming home."],
        },
        {
          label: "Nice",
          reply: ["It was nice."],
        },
      ],
    },
    replies: [
      [
        "I've read that one four times, and I haven't read it to anybody. I went and sat with her mother. I've put a cushion on the wall where Josette likes to sit, and I didn't say what it was for. Thank you for telling me. I don't think I liked it. I'm glad that I know.",
      ],
      [
        "She's got a bit of a knee. She said that you'd have mentioned it, and I said no, and she said oh. I expect you were busy. She likes to look at the sea now. She never used to, she used to say it was only the sea.",
      ],
      [
        "I told her mother that it was nice, because you'd said so. And then Josette came up the path, and sat down on the step before she'd got to the door. She asked me what you'd said about it. So I told her. She laughed until she had to hold on to the wall, and then she said, 'That's what I put.'",
      ],
    ],
  },
  told: {
    why: {
      speaker: "Twinge",
      lines: [
        "They were happy, you know. They thought that they were monsters. You didn't have to tell them. Why did you?",
      ],
      answers: [
        {
          label: "You weren't happy.",
          reply: ["No. But there's one of me. / Thanks, though."],
        },
        {
          label: "Because it was true.",
          reply: ["Lots of things are true. I've a whole letter of them upstairs."],
        },
        {
          label: "I couldn't face the sock again.",
          reply: ['She laughs, and says "ow", and holds her knee. Six people bring her a cushion.'],
        },
      ],
    },
    letter: {
      lines: [
        "Dear [character name], Everybody is well. Josette's mother has asked me to ask you something, because you've been out that way. Josette went off last year to stay with some people who have a big house, and she says that it's lovely. She has said it eleven times now. She's used the same word every time. I said that if anybody would know, you would. What's it like there? Love, Clara.",
      ],
      answers: [
        {
          label: "Straight",
          reply: ["It hurt her, and she didn't want you to know. It doesn't now."],
        },
        {
          label: "Leaving something out",
          reply: ["It's a big house. She has a good chair."],
        },
        {
          label: "Nice",
          reply: ["It was nice."],
        },
      ],
    },
    replies: [
      [
        "I've read that one four times, and I haven't read it to anybody. I went and sat with her mother. I've put a cushion on the wall where Josette likes to sit, and I didn't say what it was for. Thank you for telling me. I don't think I liked it. I'm glad that I know.",
      ],
      [
        "She's got a bit of a knee. She said that you'd have mentioned it, and I said no, and she said oh. I expect you were busy. She likes to look at the sea now. She never used to, she used to say it was only the sea.",
      ],
      [
        "I told her mother that it was nice, because you'd said so. And then Josette came up the path, and sat down on the step before she'd got to the door. She asked me what you'd said about it. So I told her. She laughed until she had to hold on to the wall, and then she said, 'That's what I put.'",
      ],
    ],
  },
};
