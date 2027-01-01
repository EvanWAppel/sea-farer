import { spoken } from "../dialogue";
export const SEA = "Blue Murder";
export const pictures = {
  picnic: {
    path: "outcomes/blue-murder/picnic.jpg",
    description: "Corm holds a sandwich beside the open lid in the wicker man’s leg.",
  },
  asleep: {
    path: "outcomes/blue-murder/asleep.jpg",
    description: "Queen Skathe snores on deck with her head on a coil of rope.",
  },
  packed: {
    path: "outcomes/blue-murder/packed.jpg",
    description: "Queen Skathe stands aboard with nine axes and a turnip.",
  },
  crabs: {
    path: "outcomes/blue-murder/crabs.jpg",
    description: "Queen Skathe beams as one of the marching crabs salutes her.",
  },
};
export const locals = [
  {
    island: "Highwater",
    name: "Queen Skathe",
    portrait: "contacts/blue-murder/skathe.jpg",
    scene: "A fort on a beach, with every spear pointing at the water.",
    description:
      "Queen Skathe stands in blue war paint above the beach. The fort’s spears point out to sea.",
    greeting:
      "You're dry. Why are you dry? There's a *war* on. I've got a curse behind the eyes, and the sea's attacking at six, so talk while I sharpen something.",
    holiday:
      "I lay down, and nothing attacked me. I got up to check, and then I lay down *again*. A boy brought me a drink with a hat on it. I've brought you a stick of sugar with the name of the town all the way through it. I don't know how they get it in there. Witches.",
    beaten:
      "When you knocked me down, I went away for three days. There was nothing there, and nobody in it, and I didn't have to hit it, and it was *wonderful*. What do you call that? Hit me again some time. Not today, I've got a tide.",
    crabs:
      "Ranks! The crabs had *ranks!* They wheeled left! One of them saluted me, and I thought, oh, you lovely little sod. Thirty-one fucking years I've waited for that sea to bring some friends.",
  },
  {
    island: "Leftover",
    name: "Ossel",
    portrait: "contacts/blue-murder/ossel.jpg",
    scene: "A perfect ring of enormous stones, and one more, lying in the grass.",
    description: "Ossel stands by a ring of stones. One more lies in the grass.",
    greeting:
      "Welcome to the circle. It is perfect. It is complete. Kindly don't look behind you, there is nothing in the grass.",
    holiday:
      "We have discovered that the stones have a shady side. Nine hundred years, and nobody had thought to go and sit in it. Brother Alder has been sitting there since Tuesday. We believe that he is happy. We are waiting for him to wake up, so that we can ask.",
    beaten:
      "The stones foretold that Queen Skathe would fall. They have foretold it every day for twenty years, and every day I have announced it. I want you to know that it was a very good feeling, being right.",
    crabs:
      "A crab is sitting on our bench. We have held a meeting about it. It is a better druid than some of us.",
  },
  {
    island: "Thrice",
    name: "Hepzie, Maudlin and Griss",
    portrait: "contacts/blue-murder/witches.jpg",
    scene: "One hill with three cottages on it, each with its own weather.",
    description:
      "Hepzie, Maudlin and Griss hold their diaries. Rain, sun and snow fall on three cottages.",
    greeting:
      "“There's somebody at the door.”\n“Is it the eighteenth already?”\n“It's not *for* you, Griss. Nobody ever comes for you.”",
    holiday:
      "“The queen's gone on *holiday*.”\n“What's a holiday?”\n“You go away, and nobody can find you.”\n“Do they do a Thursday?”",
    beaten:
      "“We watched you beat the queen. We saw it in the cauldron.”\n“We saw it out of the window.”\n“We saw fuck all. Griss was standing in front.”",
    crabs:
      "“It wasn't us who sent those crabs.”\n“It might have been us.”\n“Somebody left the lid off the cauldron, and I'm saying nothing, *Maudlin*.”",
  },
  {
    island: "Froth",
    name: "Edda",
    portrait: "contacts/blue-murder/edda.jpg",
    scene: "A wooden hall with a hole in the wall, the shape of a man.",
    description: "Edda raises an eyebrow by a man-shaped hole in the wall of the hall.",
    greeting:
      "Mind the hole in the wall. That's my lad going out. The other hole's him coming back in. *OSWIN! WIPE YOUR FEET!*",
    holiday:
      "Oswin goes down at two every afternoon now, and so do I, and so does the whole fucking hall. Somebody came to burn us out last Wednesday. He saw us all asleep, and he tiptoed off again. You could rob us blind. Just please don't wake Oswin.",
    beaten:
      "Oswin cried when you knocked the queen down. He'd never seen anybody go down like that and not be dead. Then he asked if he could go next. I said, after your nap, love.",
    crabs:
      "Oswin's brought a crab home. It's in his bed, with the blanket pulled up. He's called it Colin. It bit the priest. I said it can stay, but I'm not having it at the table.",
  },
  {
    island: "Soak",
    name: "Peat",
    portrait: "contacts/blue-murder/peat.jpg",
    scene: "A warm, brown, very peaceful bog.",
    description: "Peat smiles, chin deep in the steaming bog, duckweed in his hair.",
    greeting:
      "Is it morning? Don't tell me. Which century is it? Don't tell me that either. Could you push a bit more of the warm mud this way?",
    holiday:
      "I hear your queen's gone off for a soak. I had a queen in here with me once. She only got in to hide from somebody, and she stayed four hundred years. Lovely skin. Hardly said a fucking word. I think about her every day, when I think.",
    beaten:
      "I heard the queen shouting at you, and then I heard her stop. I liked the second bit. If it stays this quiet, I might open an eye. Not this one.",
    crabs:
      "Something's got hold of my toe. It feels like a crab. No, leave him. He's not doing any harm. He's holding on quite *nicely*.",
  },
  {
    island: "Upstanding",
    name: "Dulcie",
    portrait: "contacts/blue-murder/dulcie.jpg",
    scene: "A giant cut into the chalk of the hillside, naked, and *very* pleased.",
    description:
      "Dulcie with her shears. A chalk head and arms rise above a hill dotted with sheep.",
    greeting:
      "That's my giant, up on the hill. He was only a little fella when I started. I just neaten him. You can see him from Arcadia now. They've written to complain.",
    holiday:
      "I've got my feet up, and the giant's coming down lovely. Thirty years I've been up that hill with the shears, thinking that he needed me. He's only what you'd call *pleased to see you* now.",
    beaten:
      "Queen Skathe's gone down, and so has my giant. It's been a funny old week for standing up.",
    crabs:
      "Those crabs went straight up my giant, in formation. All the way up. I shouted, mind the edges! And they *did*, they were ever so careful. They've put a little *flag* on the end of him.",
  },
  {
    island: "Wicker",
    name: "Corm",
    portrait: "contacts/blue-murder/corm.jpg",
    scene: "A wicker man, six storeys tall, with a voice coming out of it.",
    description: "Corm peers out through the wicker giant’s head, high above the cottages.",
    greeting:
      "Hello! I'm up here, in the head. No, I'm fine. I live in here. I like it. What's the weather like? I can only see a bit of it.",
    holiday:
      "I've had nine orders for picnic hampers. Nine! With a strap! I wove a man six storeys tall, and I never once asked what he was for. Nobody wants a big man with no door in him. I can't think what we were fucking *doing*.",
    beaten:
      "I had a lovely view of you fighting the queen, from up in the head. I went up there on purpose, with a cushion. I can get out whenever I like, now there's a lid. Look. Out. In. Out.",
    crabs:
      "The crabs are inside my wicker man. They've *all* got in. They marched in with their heads up, and now they're going round and round, pretending that they like it in there. They can't get out either, and do you know, I've not said anything.",
  },
  {
    island: "Refrain",
    name: "Cuthwin",
    portrait: "contacts/blue-murder/cuthwin.jpg",
    scene: "A hall full of benches, and nobody on them.",
    description: "Cuthwin sleeps against his harp in a hall of empty benches.",
    greeting:
      "I'll sing you the First Battle of the Beach. 'The sea came in, and she struck it, and...'\n(He is asleep.)",
    holiday:
      "I've got a new song. It's about a duck. It goes on a pond, and then it gets off the pond. Nobody dies. There were big men crying. They made me sing it *four fucking times*.",
    beaten:
      "'And then a stranger knocked her down.' That's you, that is. It's the first new line in thirty years. I'd forgotten that I'm supposed to think of them. I had to have a little sit down before I sang it.",
    crabs: "'And then there were *crabs*.' It writes itself! I've had to buy more harp!",
  },
] as const;
export const ebba = {
  island: "Highwater",
  name: "Ebba",
  portrait: "contacts/blue-murder/ebba.jpg",
  scene: "A fort on a beach, with every spear pointing at the water.",
  description: "Ebba stands by the fort with streaks of blue paint across her cheeks and forehead.",
  greeting:
    "Queen Skathe's left me the fort while she's off on this holiday of yours. She's never been away before. She wrote me a list of what to do. It says 'hit it'.",
  holiday:
    "The tide came in, and we didn't hit it. We sat on the beach, four hundred of us in a row, with our boots off. It looked at us, and then it went out again. It's been doing it on its *own*. Nobody says a fucking *word* to Queen Skathe. Swear it. Swear on your axe.",
  beaten:
    "The queen slept for three days after you hit her, and the tide went out on its own, six times. I counted. I made everybody else look at the wall. We've told her that we fought it off. There's a monument. Don't read it too closely, we did it in a hurry.",
  crabs:
    "I've been bitten on both feet by the same crab. He did the left, he waited for the order, and then he did the right. He's very well trained. I've written to his commanding officer.",
};
export const oswin = {
  name: "Oswin",
  description: "Oswin, a huge blond man in sheepskin, yawns on a pile of blankets.",
  portrait: "contacts/blue-murder/oswin.jpg",
};
export const pilgrim = {
  name: "A pilgrim",
  description: "A pilgrim in a brown hood reads the sign at the edge of the bog.",
  portrait: "contacts/blue-murder/pilgrim.jpg",
};
export const nap = {
  name: locals[7].name,
  description: "Edda asks for quiet. Cuthwin and Oswin are fast asleep.",
  portrait: "contacts/blue-murder/nap.jpg",
};
export const diaryLines = [
  spoken("Hepzie", "Mondays is toads. Tuesdays is getting over the toads."),
  spoken("Maudlin", "I can't do a full moon. I'm a completely different person."),
  spoken("Griss", "I've put 'curse Maudlin' every Friday. I can move it. I'd rather not."),
];
export const explain = [
  ["You need a holiday.", "Is it far? Is it well defended?"],
  ["It's a place where you lie down.", "Among the *dead?*"],
  ["There are chairs.", "I've seen a chair. I hit a man with it."],
  ["Nobody attacks in the evening.", "Then when do they fucking *attack?*"],
  ["You can sleep in the day.", "On *purpose?*"],
  ["You get in the water.", "I get in the water twice a day.", "You don't hit it.", "...Go on."],
  ["And the tide can wait.", "It has never waited. It's a *shit*."],
  [
    "You eat outside.",
    "I've eaten outside for thirty-one years. There was sand in it.",
    "There's sand in this one too.",
    "So it's *good*.",
  ],
  [
    "There's a man who sings.",
    "How many dead are in the song?",
    "None.",
    "Then what's he got to sing about?",
  ],
];
export const charge = [
  "There's an army running down the beach at you. They are blue. They are screaming. There are about four hundred of them, and there is one of you.",
  "They go round you. Somebody says “'Scuse me.” Then they all run into the sea.",
  "They hit the sea with axes. They hit it with hammers. One man is biting it.",
  "The tide goes out. Everybody cheers. Somebody is carried up the beach on a shield, like a dead hero. He's only tired. Nobody here knows the difference.",
  spoken("Queen Skathe", "That's the sea beaten! Same again tonight! Who's the dry one?"),
  spoken("The crew", "Captain, do we... is that *our* sea they're fighting? Whose side are we on?"),
];
export const asks = {
  Leftover:
    "Our circle took nine hundred years to build, and two hundred men with bad backs. We followed the plan, and there is one stone left over. We have taken the circle down and put it up again, twice, and there is always one left over. It is lying in the grass. We walk round it, and nobody mentions it. We have begun to suspect the plan. If you can tell me what the last stone is for, you may have the island.",
  Thrice:
    "“We three ought to meet again.”\n“We said that forty years ago. We live next *door*.”\n“When did we last manage it?”\n“That was *your* fucking wedding, Hepzie.”\n“You there, with the boat. Find one evening when we're all free, and you can have the hill.”",
  Froth:
    "My Oswin's a berserker, and he's not had a wink since the lambs came. They all say, ooh, the rage is on him, and they keep out of his road. But I'm his mother. He had that same face when he was three. He's not angry, he's overtired. He's just headbutted a cow and burst into tears. He won't lie down for me. Get him down, and get Cuthwin from Refrain to sing him something *dull*, and the island's yours.",
  Soak: "I only got in for ten minutes. But pilgrims keep finding a hand, and there's a shout, and they pull me out, because they think I'm a body. They wash me. They sing. They say that I was somebody. Then they bury me in a fucking *box*, and I have to walk all the way back in the dark, in a nightie. Tell them that there's someone in here, would you? You can have the rest of the island. I only use this bit.",
  Upstanding:
    "I go up on a Friday with the shears, and I trim the grass round him. Only the scruffy bits. But each week he comes out an inch bigger, and there's one part of him that's nearly reached the harbour. By spring it'll be in the shipping lane. He'd go down by himself if I left him alone. I've tried. I get as far as the gate. You'd have to take the shears off me. Do that, and the island's yours. I might bite.",
  Wicker:
    "I wove this fella from the inside. You start at the feet, and you get a rhythm going, over, under, over, under, and it's ever so soothing. Then you do the last bit, and you think, oh. That was Tuesday. I did think of a door. I thought of it on Wednesday. I'm not stuck. But if somebody had a good reason to cut a hole in him, I'd let them have the island. Have you got any food on you? I'm only asking.",
  Refrain:
    "I'm the queen's bard, and she wants a song about every battle she's had with the sea. That's twenty-two thousand, in order, at every feast, and they're all the *same*. By the ninth, my own fucking voice has tucked me in. I've never heard how it ends. Nobody has. They've all gone home by then, and somebody's put a blanket on me. Keep me awake to the end, and the island's yours.",
};
export const words = {
  mornings:
    "Ebba says the lads held the sea. All of it? Every tide? Without *me?* ...They're good lads. I thought that if I stopped, it'd all come in. Right. I'll take the mornings from now on. The sea can have the evenings off.",
  bar: "I've taken the bar. It was undefended. They gave me a cheer, and a drink with a little paper tree in it. Everybody here dances in a line with their hands on the next man, and not one of them's fallen out. I could take the whole *disc* with these people.",
  wristband:
    "Home? I've got the wristband on, and it doesn't come off. I've tried teeth. For thirty-one years I've had a sea to fight at six o'clock, and there's nothing here at six. I'm *fucking delighted*.",
  bench: "It's a *bench?* One bends? In the middle? And then one simply... Oh. Oh, my *knees*.",
  queue:
    "The other druids form a queue for the bench. It is the first thing that they have ever queued for. It goes all the way round the stone circle and joins up with itself, and now nobody knows who's next.",
  evening:
    "“Well.”\n“Well.”\n“This is nice.”\n“Shall we do it again?”\n“When?”\n(Nobody says anything for a long time.)",
  oswin: "I'M NOT TIRED! I'M NOT TIRED! I'M NOT... I'm just going to shout from down here.",
  sleep:
    "'The sea came in, and she struck it, and...' (Cuthwin and Oswin are both asleep. So is our bosun.)",
  shh: "Shh. Look at him. Forty stone, and he's never hurt a soul that didn't come near him.",
  pilgrim: "'Engaged.' Oh, I *beg* your pardon. We'll come back in a thousand years.",
  shears:
    "Could I just do the one blade of grass? With my teeth? No. No, you're right. Keep the shears. Take me home.",
  sheep:
    "I've not touched the giant all week, and he's going down. A few sheep have settled in the long grass, just there. It's hard to say whether he minds.",
  picnic:
    "Good morning. I was just passing, and I couldn't help noticing. That's the finest picnic basket I've ever seen.",
  lid: "...Yes. Yes! It's a picnic basket! That's what it is! And what a picnic basket wants is a *lid*. Could you cut one? About as wide as, say, me?",
  mustard: "Thank you. We never speak of it. Is there any mustard?",
  hint: "There was a sailor through here who'd heard a woman sing two notes at once, out in Tena. Drunk as fuck, she was, and she never once dropped off. If you could learn that and come back and teach me, I might stay awake.",
  kettle: "Two notes at once sound like a bee in a kettle, and also like the kettle.",
  duet: "There's *two* of you! Do it again! So one of me can sing, and the other one can keep a fucking eye on him!",
  saga: "'...And she won.' That's how it ends! They all end like that! Twenty-two thousand! You could have just *told* me!",
  seven:
    "You've got seven of my islands, and everybody on them's *smiling*. I went to see my own druids, and they're bent in the middle. Edda's lad said 'good afternoon' to me. There's no such thing as a good afternoon. Now you'll be wanting this one. What have you done to them all, and does it hurt?",
  curse:
    "I'd ask you to fix my curse, but Ossel's looked at it, and he says it's the time of year. It sits behind the eyes. It comes on after the second battle, like somebody leaning on a door. I've had it since I was nineteen. I killed a man once who said I looked tired.",
  postcard:
    "Look at that postcard on my wall. Mai Tai Town, it says, and 'WISH YOU WERE HERE.' No name. No army. Nine years I've had it, and I look at it every night before the second tide. Nobody's ever wished that about me. Whoever sent it, I'd like to fucking *oblige* them.",
  noTown:
    "So Mai Tai Town isn't yours? Pity. If it was, I'd make you take me. Stop looking at my postcard, then. I found it, and I'll die finding out who wrote it. If you want this island, you'll have to knock me down for it.",
  mark: "What's that on your wrist? That's Mai Tai Town's mark? And you went in there and came *out?* Right, I'm coming with you. Somebody hold my axe. No. I'm bringing my axe.",
  trap: "There's an admiral in a fast ship who says Mai Tai Town's a trap. They put a bracelet on you, she says, and then you never leave. Well, nobody leaves *here*, and nobody's ever given me a fucking bracelet.",
  proof:
    "Before I go anywhere, you lead the army down the beach for me. Once. Tonight. If you can hold the sea, I can be spared. If you can't, we're all drowned, so I'll hear no more about it.",
  lead: "You run down the beach with four hundred blue people behind you, and you hit the sea. It goes out. It would be wrong to say that you feel nothing.",
  packed: "Queen Skathe has packed for her holiday. It is nine axes and a turnip.",
  ashore: "It's warm. Nobody's armed. There's a man asleep in the *open*. What did this to them?",
  lenny: "First time? You want to get some oil on that. You've gone blue.",
  pell: "Welcome, madam. Nine axes. Will that be a double room?",
  chair:
    "Queen Skathe sits in a deckchair, and it folds up on her. They fight. She wins. She sits in another one. Nobody breathes.",
  blessing:
    "Is this it? I just... lie here? Nobody's *doing* anything, and it's all still there. Take my blessing. Take Highwater. Take a pilot. Take the fucking *axes*. Shh. I'm doing a holiday.",
  fight: "You want to fight me? You'll have to be quick, I've got the sea at six.",
  shout: "You're *worse* than the tide! The tide comes *back!*",
  loss: "You fought well! You were very wet! Come back tomorrow, I can do a quarter to three.",
  beaten:
    "Oh. I'm... going over. Oh, that's... it's *soft* down here. Why did nobody say it was...",
  crew: "“Is she dead?”\n“She's snoring.”\n“Get her a blanket.”\n“You get her a fucking blanket.”",
  victory:
    "Three days! Who held the sea while I was gone? *They* did? All six tides? Look at them, they can't look at me, they're that proud. Good lads. You've got my blessing, and this island, and a pilot. Now get off my beach, I'm late.",
  out: "You shout it at the sea. The tide goes out. It keeps going out. You can see things that nobody was meant to see. Then, a long way off, there is a clicking.",
  crabs:
    "The tide comes back in, and it's brought an army. It is crabs. They are in ranks. The one at the front has a very small flag.",
  sign: "There's two ENGAGED signs by the bog now. We only painted one. Peat must have got out when nobody was looking, done another and got back in. The handwriting's fucking beautiful. We've kept the spare.",
};
export const letters = [
  "We held the sea again. Heavy losses. (Ebba lost a boot.) Do not hurry back.",
  "The sea tried the left side of the beach on Tuesday. We were ready. We have a chair there now, for strategic reasons.",
  "You would have been proud of us. There was a big wave, and we looked at it very hard.",
];
export const passage: Record<string, string> = {
  "The Place It Breathes Out": "This sea's breathing. Good. Then it's got a *throat*.",
  "The Small Hours": "Is that cat with us?",
  "The Afterglow":
    "These people are dead, and they've still got *jobs*. And you said that I needed a lie-down.",
  Greenwood: "Those trousers are empty. I fought beside a man like that.",
  "Ur-Gamesh":
    "They kill people here for gods who've never once turned up. My enemy's here twice a day. There's a lesson in that, and I don't fucking want it.",
  "The Neighbours": "They're fighting over a *spoon*. Oh, this is lovely. Can we stop?",
  "The Bleeding Edge":
    "So that's where the sea goes when it falls off. Have I been pushing it *off* there, all this time?",
  Kopekiya:
    "They asked me to fill in a form. I filled it in with an axe. They want their desk back.",
  Tena: "Small horses. Small islands. Big men. Somebody here has done their sums wrong.",
  "The Reasonable Sea":
    "Nobody's shouted at me all day. Is this it? Is this the holiday? No? There's *more?*",
};

export const rules = {
  distance: 5 as const,
  grumble: 0.6,
  week: 7,
  year: 365,
  stay: 14,
  evening: 0.25,
  voyage: 4,
  sleep: 3,
  letterDays: 2,
  shrink: 0.09,
  visits: 5,
  tide: 0.5,
  low: 0.045,
  charge: 0.04,
  slow: 0.08,
  round: 0.018,
  rockRadius: 48,
  rockDamage: 8,
  delay: 0.02,
  rocks: [
    [-1500, -1450],
    [1200, 950],
    [-1600, 850],
    [900, -1700],
  ] as const,
  coracles: 5,
  range: 640,
  bump: 2,
  reach: 42,
  afloat: 1,
  price: 180,
  nerve: 1.6,
  board: 1.35,
  rail: 1.65,
  repair: 1.3,
  needs: 0.88,
  mends: 2,
  fight: 350,
  rig: 60,
  escort: 180,
};
export const labels = {
  ask: "Ask how",
  teach: "Teach him throat singing",
  likely: "A man in a bath, probably",
  three: "Three women, probably",
  lenny: "Lenny",
  pell: "Mr. Pell",
  signOnHill: "FREE FRUNKLE",
  fight: "Fight Skathe",
  explain: "Explain a holiday",
  charge: "Lead the charge",
  aboard: "Take her aboard",
  boat: "Send her by boat",
  back: "Put her ashore",
  again: "Go back",
  invitation: "Queen Skathe wants you at Highwater.",
  sign: "The other ENGAGED sign",
  queen: "Queen Skathe",
  watch: "The crew",
  army: "The army",
  escort: "Skathe's guard",
  days: ["Wednesday", "Thursday", "Saturday", "Sunday"],
  free: "Free",
  busy: "One of them's busy. Try another evening.",
  walk: (island: string) => `Walk to ${island}`,
  letter: "A letter for Skathe",
  post: "Skathe got to Mai Tai Town. Her blessing came by post.",
  bar: "Talk to Skathe",
  home: "When are you coming home?",
  quiet: "The town is empty and silent, and she looks terrified. Then she sleeps for four days.",
  party: "She joins the conga. She thinks it's a war dance.",
  nap: "Nobody has told her about naps, so she sleeps standing up.",
  picnic: "Nobody has told her about picnics, so she eats the basket.",
  chair: "The deckchair",
  tan: "Queen Skathe's home, in sandals, with a tan under the blue.",
  splash: "Skathe swam home from the wreck. She lost her turnip, and she's cross about it.",
  smoke: "Corm asks you to smoke outside.",
  towels: "Somebody asks if you've brought your own towels.",
  agreement: "Skathe and Captain Sarnai approve of each other at once. It is a little alarming.",
  hum: "The Tenerai in the crew hum along.",
  captain: "Captain Sarnai hums along.",
  rock: "Low tide. We've hit a bare rock!",
  coracle: "A coracle bumps the hull. It was on its way to hit the sea, and it can't steer.",
  turn: "The tide turns. Skathe breaks off to go and fight it.",
  beach: "The tide turns at six and twelve. Skathe fights slower just after a charge.",
  closed: "Day Off. Your harbours and markets are shut today.",
  blue: "The hull is blue for good. So is a little of everybody aboard.",
  tonight: "Same again tonight.",
  after: "Three days later",
  town: "Last Call",
  you: "You",
};
