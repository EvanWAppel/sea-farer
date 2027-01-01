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
  fingerUp: "Mr. Chafe is standing quite still, with one finger up, in the middle of a word.",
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
  carpenter: "You leave it alone. The carpenter opens it.",
  man: "The carpenter",
  you: "You",
  thanks: "Thank you.",
  what: "For *what?*",
  again: "Look round",
  plug: "Pull the plug",
  dry: "The water drains away. Somebody has written on the bottom of the bath:",
  squelch: "Your left sock squelches.",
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
  sling: "Dame Agony looks at Twinge's sling for a long time before she says anything.",
  homeSling:
    "Twinge goes home to Arcadia, where she's called Josette. She's still got her arm in the sling.",
  againMonday: "The Order hold a scrum meeting every Monday now.",
  actions:
    "The list of actions from the scrum meeting is still up on the wall, and your name is on it.",
  sorry:
    "And we're all very sorry about the scrum meeting. I know that it was your idea. We need the practice.",
  hear: "Can they hear?",
  lesson: "Learn to apologize",
  chair:
    "Josette is home for good. Somebody's put a chair out for her in the sun, and it's a level one.",
  rain: "Josette is home for a fortnight, and Mr. Chafe has come with her to carry her bag. At four in the morning he hung out the whole of Arcadia's washing, without being asked, and it's raining. Everybody tells him how kind he is. He has to go and sit down.",
  take: "Take Josette to Tender",
  knee: "I sat with them all, and I told them about my knee. I've never told anybody in that house about my knee.",

  visit: "Josette goes round the house and sits with each of them for a while.",
  home: "Josette is home in Arcadia again.",
  next: "Go on",
  returned: "The carpenter is back aboard.",
  table: "The carpenter is at the long table with a napkin on, waiting for his supper.",
  stopped: "They're all standing like statues, just where they were when you thanked them.",
  apology: "Apologize · One day",
  apologized:
    "You apologized, and you meant it. For the rest of the day the crew don't know where to look.",
  black:
    "A black boat draws alongside. It's the Order, and they've come to help. They patch the hull with their good tablecloth. Then they sort everything in the hold by how it feels.",
  headwind:
    "They call this wind the Headwind. It blows in your face whichever way you turn, and it's rather proud of itself.",
  pin: "We've hit the Pins and Needles. They're rocks, and they're so fucking thin that you can't see them end on.",
  buoy: "The bell buoy waited until everybody had dropped off, and then it rang. The crew will be tired until we're out of earshot.",
  thank: "Thank you for waiting until we'd had our tea.",
  perk: "Many Thanks",
};

export const story = {
  sceneTitle: "The pleasure is mine",
  scene: "A huge black house with one very small, very hard bench outside it",
  jar: "There's a pickle jar aboard that nobody can open. The lid says OPEN OTHER END. So does the other end.",
  quay: "A row of tall, solemn people in black leather is waiting on the quay. They're all looking at your pickle jar.",
  bernard:
    "I didn't buy that jar. It was in with the onions. I've had a go at it, and the big lad's had a go, and we've run it under the tap. It says to open the other end. So I turned it over, and that end says to open the other end.",
  arrival: [
    "A bell tolls, and there are tall, solemn people in creaking black leather standing on the deck.",
    'You opened it. / "It was stuck," you tell them. / Which of you wishes to suffer?',
    'The carpenter thinks that they said "supper", and puts his hand up. They take him.',
    "Supper? Lovely. Is it far? Only I've not eaten since noon. What is it, d'you know? Is it a pie?",
    "One of the Order\tHe's *eager*. What do we do if they're eager?",
    "There was one pickle in the jar. It's the best that anybody aboard has ever had, and there's only the one.",
  ],
  first:
    "Welcome to Tender. Wipe your feet. You'll find that it does no good. I am Dame Agony, and this is the Order. We torment people. There is no suffering on the disc so fine that we haven't had it done to us twice and written it down. People come to us as they are, and they leave with a limp, or a cough, or a very slight doubt. Your carpenter is at the long table. You may have him back when he's finished his supper. He won't be finished.",
  greeting: "You came back. They do. Sit there. No, the *bad* one.",
  wants:
    "To hurt people beautifully. Anybody can drop a brick on a foot. I want a man to go home, and be perfectly happy, and then at four in the morning remember something that he said at a wedding.",
  shoe: "Oh, constantly. I've a stone in this shoe that I've had since I was nineteen. I wouldn't be without it. It was a present.",
  treat: "A treat? It is an *agony*. ...It's a lovely one. Is there something that you wanted?",
  twinge:
    "Twinge is our newest. She's been with us for eleven months, and I have great hopes of her. She has the best wince that I have ever seen, and she does it without being asked.",
  buy: "Buy it? For how much? No, that would be quite fair. I couldn't possibly.",
  finger:
    "Mr. Chafe has been standing in the sock room since breakfast with one finger up. I've spoken to him twice, and he won't finish his sentence. I thought at first that he was being *subtle*.",
  quiet:
    "It's very quiet, isn't it? You've talked to everybody in my house, and they've all stopped dead. I keep listening for the chairs. I laid thirty-six places for supper tonight, out of habit, and nobody came. I'm not enjoying it nearly as much as I should.",
  praise: {
    cork: "I've heard about The Place It Breathes Out. Something very large had been trying to say a word for longer than there have been people, and you put a lighthouse in its mouth. What was the word? You don't *know?* Oh, that's good. Oh, that's the best part.",
    list: "Eight people stopped here to ask the way, in a black and gold boat. They were charming. They told us that you'd sat at their table, and eaten their pudding, and given them a *name*, and now they were on their way to that person's house. We have been at this for two hundred years, and not one of us has ever thought of simply telling somebody where a person lives. I had to sit down. Would you sign the book?",
    kept: "We had a priest from Ur-Gamesh here, on the rack. He talked about you the whole time. They offered you their last island, and they asked you if the sacrifices should go on. And you didn't shout, or have anybody whipped. You said *yes*, and then, I'm told, you asked about the bitumen. Brother Stump wept. The restraint of it.",
    force:
      "A man came through with the trade boats, and he'd met somebody with a bandage on. You'd wanted their island, so you'd had them knocked down for it. He said that you hadn't even looked *cross*. I've had that put up over the stairs.",
    goat: "You burned the goat in The Small Hours, so it's still the night before the festival there. They all go to bed thinking that it'll be tomorrow, and it never is. I have been trying for a *nearly* like that my whole fucking life, and all I've got is the bath.",
    organized:
      "Everybody in Kopekiya was freezing. You found the form that said they could be warm, and you filed it, and it was dated for spring. Miss Tepid has it copied out over her bed.",
    ride: "I've heard about Loosi's Ride, that goes off the edge of the disc. You could have put up a rail. Everybody said so. And you looked at it, and you thought, no, let them choose. They *thank* you as they go over. Somebody's niece told me. I only want to shake your hand.",
    poured:
      "I know what you did in Mai Tai Town. She made you the perfect drink, and you poured it out in front of her and said that it needed something. Did you say what? You *didn't?*",
    none: "I asked everybody who came through what was the worst thing you'd ever done. All that they could tell me was that you'd been nice, and that you'd fetched somebody a comb. I'm so sorry. It must be very hard, with a boat that size. We do run a class.",
  },
  answers: [
    {
      label: "It wasn't like that.",
      reply: ["No. It never is. That's the part that *lasts*."],
    },
    {
      label: "Thank you.",
      reply: ["Don't thank me for it. It's vulgar. You were the one who did it."],
    },
    {
      label: "I don't want to be in your book.",
      reply: ["You're already in it, dear. I left you half a page."],
    },
  ],
  book: 'Everybody in the house has a page in the visitors\' book. Nearly all of them begin, in their own writing, "Nowhere else would have me." Next to each one Dame Agony has written, "Room made." / Thirty-four pages say "Room made." Twinge\'s own line on hers is "I wondered what it was like."',
  ow: "Ow. Sorry. That was my foot. I shouldn't have left it on the stairs.",
  towel:
    "Would you like a towel? They're a bit damp. They're meant to be a bit damp. Sorry. Is it nice out? I don't get down to the door much. It's all those stairs, and Brother Stump's done something to one of them.",
  thanks: "\"That's all right.\" She waits, in case there's anything else.",
  likes:
    "Oh, yes. They're ever so attentive. / Can you keep your voice down? It's only that if I said I didn't, they'd be so pleased for me. Dame Agony would cry. They'd have a *party*.",
  came: "Nothing had ever hurt. I'm from Arcadia, and it's lovely there, you know it is. I was twenty-six, and the worst thing that had ever happened to me was a goose. Everybody else had something. People came in off the boats, and they'd look at the sea a certain way, and I'd think, I haven't got one of those. And there was this jar at the back of Mother's shelf, and it wouldn't open. / So I've got one now. I've got *lots*. It turns out that you don't look at the sea in any kind of way. You just want to go and sit down.",
  name: "It's Josette. Everybody gets a new name when they come here, and they gave me Twinge. I had hoped for Pang, but there was somebody before me.",
  letter:
    "Dear Clara, It is lovely here. The house is very big and there is always something going on. The food is nearly ready. I have made some friends, and one of them gets up at four just to do the socks! I have a bit of a knee. Please tell Mother that I am eating. Love, Josette. P.S. Don't open any jars.",
  stairs: [
    {
      label: "Is any of that true?",
      reply: [
        "All of it. That's how you do it. I read it over very carefully. There's not one lie in there, and Clara will think that I'm having a wonderful time.",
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
  nice: "Clara wrote to me about you. She said that you'd been to some awful-sounding places, and you'd told her that every one of them was nice. I thought, oh. It's not only me, then.",
  fire: 'The Order come out on the lawn to watch.\n"Left a bit!"\n"Again!"\n"Oh, the *windows!*"',
  surrender:
    "You have knocked down the east wing. There was a draught in there that took me nine years to get right. I have nothing left to teach you. Take the island. Take all of it. Would you do the kitchen?",
  hole: "We've left the hole that you made in the house. We have our tea in front of it.",
  sling:
    "I was on the stairs when you shelled the house. You weren't to know. It's only my arm. They've all been in to tell me how lucky I am.",
  write:
    "I was writing to Clara, and I've had to stop, because you've hurt my arm and I can't hold the pen. So you write it. Put that it was you, and that I was on the stairs, and that it's my good arm. You don't have to say sorry. Just put what happened, and sign it, and send it to her.",
  written:
    "Read it to me. ...No, that's right. That's what happened. Thank you. You can carry the towels down, if you're going that way.",
  refused: "No. I know. It's horrible, isn't it, when you have to actually *write it down?*",
  clara:
    "Thank you for telling me about Josette's arm. I read your letter to everybody, and then I wished that I hadn't. I've told them all that it must have been an accident. You didn't say that it was, so I expect you forgot. Your bucket is quite safe. Love, Clara.",
  meeting: [
    "You need a few people for a scrum meeting, so the ones you've stopped are wheeled in to make up the numbers.",
    "You\tEverybody stands up, so that it'll be quick. Then each person says what they suffered yesterday, what they're going to suffer today, and if there's anything in their way.",
    "Dame Agony\tThey stand up. And when may they sit down?\nYou\tWhen it's finished.\nDame Agony\tAnd when is it finished?\nShe has begun to write this down.",
    "One of the Order\tYesterday I suffered a splinter. Today I am going to suffer the same splinter. There is nothing in my way.",
    "Another\tYesterday I was blocked by Geoffrey. He was in the doorway.",
    "Another\tCould we talk about Geoffrey *outside* the meeting?\nThere is a long silence. Somebody groans with admiration.",
    "In the second hour somebody fetches chairs. They're Brother Stump's, so nobody's any better off.",
    "One of the Order\tWe appear to have moved on to what a splinter *is*.",
    "Another, in the fourth hour\tHow big would you say that the splinter was? In *shirts?*",
    "Dame Agony, in the sixth hour\tTwo hundred years we've been tormenting people. We've done the rack. We've done the sock. I've written four hundred pages on draughts. And you walk in here off a boat, and you ask how everybody's *getting on*. Why did I never think of it?",
    "Dame Agony\tSame time on Monday?",
  ],
  log: "We held a scrum meeting. It took six hours. Nobody was hurt. Nobody was anything. I've an action to take away, and I don't know what the fuck it is.",
  stopped: [
    "You took in everybody in this house, when nowhere else would have them. Thank you.",
    '"That was *not* kindness. They were cold, and they were on my step, and there were a great many rooms. I gave them the worst fucking beds in the house. I have never in my life..." But you\'ve thanked her, and she was very well brought up, so she has her hand out for you to shake. "The pleasure," she says, and looks at the hand, "is m—"',
    "The whole house has stopped. You can hear a tap somewhere. It was always dripping. It was supposed to be annoying.",
    "Twinge shuts a window, so that Miss Tepid isn't standing in the draught, and then she opens it again. \"She'd want it open,\" she says. \"Sorry. I don't know what she'd want.\"",
  ],
  told: [
    "Mr. Chafe uses the good water, so that nobody gets a rash. Miss Tepid wears her elbow out keeping the bath warm. The whole table moved up to make room for me. You're kind to people. All of you, and you have been for years.",
    "How *dare* you? Get out of my house. We are the most dreaded people in the deep. Ask anybody! Ask... Twinge! Come down here, dear. Twinge has been with us for eleven months. Tell this person what you've been through. Tell them if anybody in this house has ever been kind to you.",
    "You've all been ever so nice. / Only it hurts. It's always hurt. I don't like it. I never have. I thought that it would be rude to say.",
    "You don't *like* it? / You said 'ow'. You said it every day. I wrote it down, I thought that it was *style*. Oh, God. We did it. We really hurt somebody. Two hundred years I've wanted to, and it's you, and you carried the fucking *towels*. / I feel sick. I don't... no. It isn't the nice kind. Somebody get that girl a chair. A level one. *Haven't we got a level one?*",
    "She can have one of mine. I've done eleven.",
    "Dame Agony goes round the house and wakes everybody up.\nMr. Chafe\t—ine. What? Why's there a coat on me?",
    '"—rs," say all thirty-one people at the long table. Then they ask who had the soup.',
  ] as const,
  hobday:
    "Is this the house where they torment people? I've booked. Two weeks, full suffering, no lunch. I rang the bell, and nobody came. There's a gentleman in there with his finger up, and I've been standing in front of him for half an hour, because I thought that he was about to *say* something. ...I must say, it's very good.",
  dust: "Good morning. I've just dusted everybody. I do them from the top down, or it gets in their collars.",
  hear: "I couldn't tell you. I say good morning to them, just in case. I turned Dame Agony round to face the sea, so that she'd have a view. And then I thought, was that kind? Because if it was, she'd hate it. So I've checked that the stone's still in her shoe.",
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
  dark: "The house is dark and very quiet, and there's somebody standing in every room. Somebody has hung a coat on Mr. Chafe.",
  light: "The lights are on. All the chairs are level, and nobody can get used to it.",
  patient:
    "Since you were last here, one of the patients from The Asylum has been to stay with Dame Agony.",
  air: "My guest said that there's a woman at The Asylum who made somebody *pay for the air*. I had to have it repeated. I thought that I'd feel envious.",
  glove:
    "Dame Agony still has her hand out. So many people have shaken it that the glove has gone shiny.",
  well: "I went to see the woman at Tell Ushmu, the one you had knocked down beside her own well. I took her some soup. It was *hot*. She asked what I wanted for it, and I said nothing, and she looked at me as if I had a knife. In two hundred years of trying I've never had a look like that, and I hated it. I'm going back on Thursday. She's low on rope.",
  roof: "I went to see a man whose roof wanted mending. I took him some soup. It was *hot*. He asked what I wanted for it, and I said nothing, and he looked at me as if I had a knife. In two hundred years of trying I've never had a look like that, and I hated it. I'm going back on Thursday. He's low on slates.",
  visitors:
    "I should have gone home on the fourteenth. I've written to say that I've been kept. In the evenings I read to them all out of the visitors' book. Yesterday I read out every page where Dame Agony had put 'Room made'. That's thirty-four times. And I looked up, and I'd have sworn that they were all standing a bit *closer*. It'll be the damp. It moves the floor.",
  refund:
    "Mr. Hobday has come for his fortnight of torment. They've given him a hot bath and a good chair. He's asked for his money back.",
  coat: "Mr. Chafe still has a coat on. It isn't the same coat.",
  dry: "I go round doing people's socks now. *Dry* ones. I get up at four, and I warm them on the pipe. I did a man in Kopekiya, and he cried. I said, what's wrong, does it pinch? He said no, it was lovely. I had to go outside. I don't think I'm strong enough for this work.",
  mother:
    "I told Mother about the house. All of it, the stairs, the lot. It took the whole of a Sunday. She said, 'I know, love. You wrote that the food was *nearly* ready.' / I do wonder about them, all standing there. I thought I might go back and sit with them. Not to wake them up. I just don't like to think of nobody being there who knows their names.",
  bell: "They've given me a bell. If something hurts I ring it, and they all come running and write it down. On Tuesday it was only a letter from home, and something in my eye. Do you know how long it takes to be comforted by thirty-four people? I'd like a *lock* for my door. Could you get me a lock?",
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
      "Left foot, please. Don't look at the sock. There, it's on. It isn't *soaking*, you'll notice. Anybody can soak a sock. This one's only damp, so you'll forget about it. That's the art of it. And then you'll stand up.",
    ],
    greeting: "How's the sock? Is it dry? It's not dry, is it? It's never going to be dry.",
    stopped: [
      "The good water? Eleven years I have wetted that sock. I get up at four to do it. I don't use the other barrel, because it gives people a rash, and nobody has ever once... You're *thanking* me? Well. The pleasure is m—",
      "He has stopped dead, with one finger up. By the evening somebody has hung a coat on it.",
    ],
    wrong: "You're too kind. You'll have another wet one tomorrow.",
    torment: "For the sock.",
    notices: [
      [
        "The clock",
        "There's an alarm clock by his bed. It's set for four in the morning.",
        "For getting up at four.",
      ],
      [
        "The barrels",
        "There are two barrels of water. One of them is marked GOOD.",
        "For the good water.",
        true,
      ],
      ["The heel", "The heel of the sock has been darned, very neatly.", "For the darning."],
    ],
  },
  bath: {
    name: "The bath",
    person: "Miss Tepid",
    first: [
      "In you get. It was hot an hour ago. That's what I want you to think about while you sit there. Somebody could have had a *lovely* bath in that. Is it nearly warm enough? Say that it's nearly warm enough.",
    ],
    greeting:
      "I've just let your bath go off. You should have been here at ten. It was perfect at ten.",
    stopped: [
      "My elbow? It does get sore. I test your bath with it every five minutes, or you'd freeze, and then you'd get *out*, and then where would we be? There's only enough hot water for one, so mine's got ice on. I lie there and I think about you being almost comfortable. Nobody has ever asked about my elbow. I don't know what to say. Well, I do. The pleasure is m—",
    ],
    wrong:
      "Oh, was the bath dreadful? Was it really? I can let the water out *slowly*, if you like.",
    torment: "For the bath.",
    notices: [
      [
        "The elbow",
        "One of Miss Tepid's elbows is red and chapped. The other one's fine.",
        "For testing the water.",
        true,
      ],
      [
        "Behind the screen",
        "There's a second bath behind the screen. It has ice on it.",
        "For the ice.",
      ],
    ],
  },
  table: {
    name: "The long table",
    person: "Brother Stump",
    first: [
      "Do sit. You'll find that the chair goes this way. And then, when you've got used to that, it goes *this* way. One leg's an eighth of an inch short. I sawed it myself. It's taken some people years to find out which leg.",
      "The carpenter, with his mouth full of bread\tIt's the back left. They're *all* the back left. I've been putting them right while I wait for my supper. I don't like to say anything, they've been ever so good to me, but whoever's making these chairs wants his fucking saw taking off him.",
      "Brother Stump\tI saw these chairs short every night, and every day eleven of them have gone level. *Level.* I lie there and I think, who would do that to a person? It's masterly.",
    ],
    greeting:
      "I sawed the chairs short again last night, and eleven of them have gone level. *Level.* I lie there and I think, who would do that to a person? It's masterly.",
    stopped: [
      "You weren't meant to notice that. The paper goes under the short leg, but only for the ones with bad backs. I keep a list, so that I don't have to ask, because they hate to be asked. And when you came in, this lot all budged up by themselves. I never said a word to them. It's a terrible thing to walk into a room, and there's nowhere to sit. Well. On behalf of the table...",
      "The whole table\tThe pleasure is ou—",
      "The table has stopped, but the soup's still sliding down it. The carpenter catches it.\nThe carpenter\tAnybody having that soup?",
    ],
    wrong: "You're very good. I do every leg by hand. You can't get that wobble with a machine.",
    torment: "For the wobble.",
    notices: [
      ["The saw", "There's a saw on the wall, and fresh sawdust under it.", "For the saw."],
      [
        "The table",
        "Thirty people have all shuffled down one place, and that's left a chair for you.",
        "For moving up.",
        true,
      ],
      [
        "The paper",
        "There's a fold of paper in Brother Stump's sleeve. It has a list of names on it.",
        "For the paper.",
        true,
      ],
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
        "You could have just told them that they were kind, you know. They'd have been horrible about it, but you could have. Why did you stop them like that?",
      ],
      answers: [
        {
          label: "They took my carpenter.",
          reply: ["Your carpenter? He says he's had a lovely time."],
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
        "I've read your letter four times, and I haven't read it to anybody. I went and sat with Josette's mother. I've put a cushion on the wall where Josette likes to sit, and I didn't say what it was for. Thank you for telling me. I don't think I liked it. I'm glad that I know.",
      ],
      [
        "Josette's home, and she's got a bit of a knee. She said that you'd have mentioned it, and I said no, and she said oh. I expect you were busy. She likes to look at the sea now. She never used to. She used to say it was only the sea.",
      ],
      [
        "I told Josette's mother that it was nice there, because you'd said so. And then Josette came up the path, and sat down on the step before she'd got to the door. She asked what you'd said about it. So I told her. She laughed until she had to hold on to the wall, and then she said, 'That's what I put.'",
      ],
    ],
  },
  told: {
    why: {
      speaker: "Twinge",
      lines: [
        "They were happy, you know. They thought that they were monsters. You didn't have to tell them that they're not. Why did you?",
      ],
      answers: [
        {
          label: "You weren't happy.",
          reply: [
            "No. But there's only one of me, and there's thirty-four of them. / Thanks, though.",
          ],
        },
        {
          label: "Because it was true.",
          reply: [
            "Lots of things are true. I've a whole letter to Clara upstairs, and every word of it's true.",
          ],
        },
        {
          label: "I couldn't face the sock again.",
          reply: [
            'She laughs, and says "ow", and holds her bad knee. Six people bring her a cushion.',
          ],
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
        "I've read your letter four times, and I haven't read it to anybody. I went and sat with Josette's mother. I've put a cushion on the wall where Josette likes to sit, and I didn't say what it was for. Thank you for telling me. I don't think I liked it. I'm glad that I know.",
      ],
      [
        "Josette's home, and she's got a bit of a knee. She said that you'd have mentioned it, and I said no, and she said oh. I expect you were busy. She likes to look at the sea now. She never used to. She used to say it was only the sea.",
      ],
      [
        "I told Josette's mother that it was nice there, because you'd said so. And then Josette came up the path, and sat down on the step before she'd got to the door. She asked what you'd said about it. So I told her. She laughed until she had to hold on to the wall, and then she said, 'That's what I put.'",
      ],
    ],
  },
};
