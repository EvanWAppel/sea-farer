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
    scene: "A fort on a beach, with every spear pointing at the water",
    description:
      "Queen Skathe stands in blue war paint above the beach. The fort’s spears point out to sea.",
    greeting:
      "You're dry. Why are you dry? There's a *war* on. I've a curse behind the eyes and a tide at six, so talk while I sharpen something.",
    holiday:
      "I lay down. Nothing came. I got up and checked, and I lay down *again*. A boy brought me a drink with a hat on it. I've brought you a stick with the name of the town all the way through it. I don't know how they get it in. Witches.",
    beaten:
      "I went away. Three days. There was nothing there, and nobody in it, and I didn't have to hit it, and it was *wonderful*. What do you call that? Hit me again some time. Not today, I've a tide.",
    crabs:
      "Ranks! It had *ranks!* They wheeled left! One of them saluted me, and I thought, oh, you lovely little sod. I've waited thirty-one fucking years for that bastard to bring some friends.",
  },
  {
    island: "Leftover",
    name: "Ossel",
    portrait: "contacts/blue-murder/ossel.jpg",
    scene: "A perfect ring of enormous stones, and one more, lying in the grass",
    description: "Ossel stands by a ring of stones. One more lies in the grass.",
    greeting:
      "Welcome to the circle. It is perfect. It is complete. Kindly don't look behind you, there is nothing in the grass.",
    holiday:
      "We have discovered that the stones also have a shady side. Nine hundred years, and nobody had thought to go round and look. Brother Alder has been there since Tuesday. We believe he is happy. We are waiting for him to wake up, so that we can ask.",
    beaten:
      "The stones foretold that she would fall at noon. They say noon every day. I have announced it every day for twenty years, and I want you to know that it was a very good feeling, being right.",
    crabs:
      "A crab has sat on the bench. We have met to discuss it. It is a better druid than some of us.",
  },
  {
    island: "Thrice",
    name: "Hepzie, Maudlin and Griss",
    portrait: "contacts/blue-murder/witches.jpg",
    scene: "One hill with three cottages on it, each with its own weather",
    description:
      "Hepzie, Maudlin and Griss hold their diaries. Rain, sun and snow fall on three cottages.",
    greeting:
      "“Who's that?”\n“Is it the eighteenth already?”\n“It's not *for* you, Griss. Nothing's for you.”",
    holiday: "“She's gone *away?*”\n“Where's away?”\n“Do they do a Thursday?”",
    beaten:
      "“We saw it in the cauldron.”\n“We saw it out the window.”\n“We saw fuck all, Griss was stood in front.”",
    crabs:
      "“We didn't do that.”\n“We might have done that.”\n“Somebody left the lid off, and I'm saying nothing, *Maudlin*.”",
  },
  {
    island: "Froth",
    name: "Edda",
    portrait: "contacts/blue-murder/edda.jpg",
    scene: "A wooden hall with a hole in the wall, the shape of a man",
    description: "Edda raises an eyebrow by a man-shaped hole in the wall of the hall.",
    greeting:
      "Mind the hole. That's him going out. The other hole's him coming back. *OSWIN! WIPE YOUR FEET!*",
    holiday:
      "He goes down at two now, and so do I, and so does the whole fucking hall. Somebody came to burn us last Wednesday, and he tiptoed back out. You could rob us blind. Please don't wake him.",
    beaten:
      "He cried when she went down. He'd never seen anybody lie down and not be dead. Then he asked if he could go down next. I said after your nap, love.",
    crabs:
      "He's brought one home. It's in his bed, with the blanket up. He's called it Colin. It bit the priest. I said it can stay, but I'm not having it at the table.",
  },
  {
    island: "Soak",
    name: "Peat",
    portrait: "contacts/blue-murder/peat.jpg",
    scene: "A warm, brown, very peaceful bog",
    description: "Peat smiles, chin deep in the steaming bog, duckweed in his hair.",
    greeting:
      "Is it morning? Don't tell me. Which century? Don't tell me that either. Could you let a bit more of the warm in?",
    holiday:
      "I had a queen in here once. She only came in to hide. She stayed four hundred years. Lovely skin. Hardly said a fucking word. I think about her every day, when I think.",
    beaten:
      "Somebody shouted, and then somebody stopped. I liked the second bit. There's been more of that lately. I might open an eye for it. Not this one.",
    crabs:
      "Something's got hold of my toe. No, leave him. He's not doing any harm. He's holding on quite *nicely*.",
  },
  {
    island: "Upstanding",
    name: "Dulcie",
    portrait: "contacts/blue-murder/dulcie.jpg",
    scene: "A giant cut into the chalk of the hillside, naked, and *very* pleased",
    description:
      "Dulcie with her shears. A chalk head and arms rise above a hill dotted with sheep.",
    greeting:
      "He was only a little fella when I started. I just neaten him. You can see him from Arcadia now. They've written to complain.",
    holiday:
      "I've got my feet up, and he's coming down lovely. Thirty years I've been up that hill with a blade on a stick, thinking he needed me. He's only what you'd call *pleased to see you*.",
    beaten: "She fell down, he's coming down. It's been a funny old week for standing up.",
    crabs:
      "They went straight up him in formation. All the way up. I shouted, mind the edges! And they *did*, they were ever so careful. They've put a little *flag* on it.",
  },
  {
    island: "Wicker",
    name: "Corm",
    portrait: "contacts/blue-murder/corm.jpg",
    scene: "A wicker man, six storeys tall, with a voice coming out of it",
    description: "Corm peers out through the wicker giant’s head, high above the cottages.",
    greeting:
      "Hello! No, I'm fine in here. I live in here. I like it. What's the weather like? I can only see a bit of it.",
    holiday:
      "I've had nine orders for hampers. Nine! With a strap! Six storeys I built that fella, and I never once asked what he was for. Nobody wants a big man with no door in him. I can't think what we were fucking *doing*.",
    beaten:
      "I had a lovely view of it from up in the head. I went up on purpose. With a cushion. I can get out whenever I like now. Look. Out. In. Out.",
    crabs:
      "They're inside. They've *all* got inside. They marched in with their heads up, and now they're going round and round, and they've started saying that they like it. They can't get out either, and do you know, I've not said anything.",
  },
  {
    island: "Refrain",
    name: "Cuthwin",
    portrait: "contacts/blue-murder/cuthwin.jpg",
    scene: "A hall full of benches, and nobody on them",
    description: "Cuthwin sleeps against his harp in a hall of empty benches.",
    greeting:
      "I'll sing you the First Battle of the Beach. 'The sea came in, and she struck it, and...'\n(He is asleep.)",
    holiday:
      "I've a new one. It's about a duck. It goes on a pond, and then it gets off the pond. Nobody dies. There were big men crying. They made me do it *four fucking times*.",
    beaten:
      "'And then a stranger knocked her down.' It's the first new line in thirty years. I'd forgotten that I had to think of them. I had to have a little sit before I sang it.",
    crabs: "'And then there were *crabs*.' It writes itself! I've had to buy more harp!",
  },
] as const;
export const ebba = {
  island: "Highwater",
  name: "Ebba",
  portrait: "contacts/blue-murder/ebba.jpg",
  scene: "A fort on a beach, with every spear pointing at the water",
  description: "Ebba stands by the fort with streaks of blue paint across her cheeks and forehead.",
  greeting: "She's asleep standing up. Don't wake her. She does her best killing like that.",
  holiday:
    "We sat on the beach. Four hundred of us, in a row, with our boots off. It came in. It looked at us, and it went out again. It's been doing it on its *own*. Nobody says a fucking *word* to her. Swear it. Swear on your axe.",
  beaten:
    "She was out three days, and it went out on its own, six times. I counted. I made everybody else look at the wall. We've told her we held it. There's a monument. Don't read it too closely, we did it in a hurry.",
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
  spoken("Maudlin", "I can't do a full moon, I'm a completely different person."),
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
    "How many dead are in it?",
    "None.",
    "Then what's he got to sing about?",
  ],
];
export const charge = [
  "They are blue. They are screaming. There are about four hundred of them, and there is one of you.",
  "They go round you. Somebody says “'Scuse me.”",
  "They hit the sea with axes. They hit it with hammers. One man is biting it.",
  "Everybody cheers. Somebody is carried up the beach on a shield. He is only tired, but he doesn't know the word.",
  spoken("Queen Skathe", "That's the morning done! Same again tonight! Who's the dry one?"),
  spoken("The crew", "Captain, do we... is that *our* sea they're fighting? Whose side are we on?"),
];
export const asks = {
  Leftover:
    "My grandfather's grandfather's grandfather followed the plan. Nine hundred years, and two hundred men with bad backs. There is one left over. We have taken the circle down and put it up again, twice, and there is always one left over. It is lying in the grass, and we walk round it, and nobody says. We have begun to suspect the plan.",
  Thrice:
    "“We three ought to meet again.”\n“We said that last time.”\n“When was last time?”\n“That was *your* fucking wedding, Hepzie.”",
  Froth:
    "He's not had a wink since the lambs came. They all say, ooh, the rage is on him, and they give him a wide road. I'm his mother. I know that face. He had that face when he was three. He says he's not tired. He's just headbutted a cow and burst into tears. I can't get near him. Get him lying down, and get somebody to sing him something *dull*.",
  Soak: "They're very respectful about it. They find a hand, and there's a shout, and out I come. They wash me. They sing. They say that I was somebody. And then I'm in a fucking *box*, and I've to walk all the way back, in the dark, in a nightie. I only got in for ten minutes. Could you tell them that there's someone in?",
  Upstanding:
    "I only take off the scruffy bits. I go up on a Friday with the shears, and I just go round him. But he's got to have an edge, hasn't he? So each week it's an inch further out. I can't leave him, I've tried, I get as far as the gate. By spring he'll be in the shipping lane. You'd have to take them off me. I might bite.",
  Wicker:
    "I'm making the most of it. Since Tuesday. You start at the feet, and you get a rhythm going, over, under, over, under, and it's ever so soothing. And then you do the last one, and you think, oh. I did think of a door. I thought of it on Wednesday. Have you got any food on you? I'm not asking for a reason.",
  Refrain:
    "It's the *tune*. She wants all twenty-two thousand, in order, every feast. I start off with a good heart. It gets to the ninth battle and my own fucking voice tucks me in. I've never heard how it ends. Nobody has. They've all gone home by then, and somebody's put a blanket on me.",
};
export const words = {
  mornings:
    "You've held it? All of you? Without me? Every tide? ...You're good lads. I thought if I stopped it'd all come in. I'll take mornings. It can have the evenings off.",
  bar: "I've taken the bar. It was undefended. They gave me a cheer and a little paper tree. Everybody here dances in a line with their hands on the next man, and not one of them's fallen out. I could take the *disc* with these people.",
  wristband:
    "I've got the wristband. It doesn't come off. I've tried teeth. I've had thirty-one years of something I had to do at six, and there's nothing here at six. I'm *fucking delighted*.",
  bench: "One bends? In the middle? And then one simply... Oh. Oh, my *knees*.",
  queue:
    "They form a queue. It is the first thing that they have ever queued for. It goes round the circle once, and stops being a queue.",
  evening:
    "“Well.”\n“Well.”\n“This is nice.”\n“Shall we do it again?”\n“When?”\n(Nobody says anything for a long time.)",
  oswin: "I'M NOT TIRED! I'M NOT TIRED! I'M NOT... I'm just going to shout from down here.",
  sleep: "'The sea came in, and she struck it, and...' (They are both asleep. So is the bosun.)",
  shh: "Shh. Look at him. Forty stone, and never hurt a soul that didn't come near him.",
  pilgrim: "'Engaged.' Oh, I *beg* your pardon. We'll come back in a thousand years.",
  shears: "I could just do the one blade. With my teeth. No. No, you're right. Take me home.",
  sheep:
    "A few sheep have settled in the long grass, just there. It is hard to say whether he minds.",
  picnic:
    "Good morning. I was just passing, and I couldn't help noticing. That's the finest picnic basket I've ever seen.",
  lid: "...Yes. Yes! That's what it is! And what a basket wants is a *lid*. Could you cut one? About as wide as, say, me?",
  mustard: "We never speak of it. Is there mustard?",
  hint: "There was a sailor through here who said he'd heard a woman sing two notes at once. Out Tena way. Drunk as fuck, he said, and never once dropped off.",
  kettle: "It sounds like a bee in a kettle, and also like the kettle.",
  duet: "There's *two* of you! Do it again! So one of me can sing, and the other one can keep a fucking eye on him!",
  saga: "'...And she won.' That's how it ends! They all end like that! Twenty-two thousand! You could have just *told* me!",
  seven:
    "You've got the lot of them, and they're *smiling*. I went to see my own druids, and they're bent in the middle. Edda's lad said 'good afternoon' to me. There's no such thing as a good afternoon. I don't like it. What have you done, and does it hurt?",
  curse:
    "It sits behind the eyes. It comes on after the second battle, like somebody leaning on a door. Ossel's looked. He says it's the year. I've had that since I was nineteen. I killed a man once who said I looked tired.",
  postcard:
    "Look at it. 'WISH YOU WERE HERE.' No name. No army. Just that. I've had it up nine years, and I look at it every night before the second tide. Nobody's ever wished that. Whoever sent it, I'd like to fucking *oblige* them.",
  noTown:
    "You've never been there either? Then stop looking at it. It's mine. I found it, and I'll die finding out who wrote it.",
  mark: "That's their mark? And you went in there and came *out?* Right. Somebody hold my axe. No. I'm bringing my axe.",
  trap: "There's a woman in a fast ship says it's a trap. She says nobody leaves. Nobody leaves *here*, and nobody's given me a fucking bracelet.",
  proof:
    "Lead them down once. Tonight. If you can hold the sea, I can be spared. If you can't, we're all drowned, so I'll hear no more about it.",
  lead: "You run at the sea. You hit it. It goes out. It would be wrong to say that you feel nothing.",
  packed: "She has packed. It is nine axes and a turnip.",
  ashore: "It's warm. Nobody's armed. There's a man asleep in the *open*. What did this to them?",
  lenny: "First time? You want to get some oil on that. You've gone blue.",
  pell: "Welcome, madam. Nine axes. Will that be a double room?",
  chair: "It folds up. She wins. She sits in another one. Nobody breathes.",
  blessing:
    "Is this it? I just... stay like this? And it's all still there? Nobody's *doing* it, and it's all still there. Take the blessing. Take a pilot. Take the fucking *axes*. Shh. I'm doing it.",
  fight: "You want me? You'll have to be quick, I've got the sea at six.",
  shout: "Hold still! You're *worse* than the tide! It comes back where you left it!",
  loss: "You fought well! You were very wet! Come back tomorrow, I can do a quarter to three.",
  beaten:
    "Oh. I'm... going over. Oh, that's... it's *soft* down here. Why did nobody say it was...",
  crew: "“Is she dead?”\n“She's snoring.”\n“Get her a blanket.”\n“You get her a fucking blanket.”",
  victory:
    "Three days! Who held the sea? *They* did? All six? Look at them, they can't look at me, they're that proud. Good lads. Take the blessing, take a pilot. Get off my beach, I'm late.",
  out: "The tide goes out. It keeps going out. You can see things that nobody was meant to see. Then, a long way off, there is a clicking.",
  crabs: "It is crabs. They are in ranks. The one at the front has a very small flag.",
  sign: "There's two of them. We only painted one. He must have got out in the night, done another and got back in. The handwriting's fucking beautiful.",
};
export const letters = [
  "Held it again. Heavy losses. (Ebba lost a boot.) Do not hurry back.",
  "It tried the left side on Tuesday. We were ready. We have a chair there now, for strategic reasons.",
  "You would have been proud. There was a big wave, and we looked at it very hard.",
];
export const passage: Record<string, string> = {
  "The Place It Breathes Out": "It's breathing. Good. Then it's got a *throat*.",
  "The Small Hours": "Is that cat with us?",
  "The Afterglow": "These ones are dead, and they've got *jobs*. And you said I needed a lie-down.",
  Greenwood: "Those trousers are empty. I fought beside a man like that.",
  "Ur-Gamesh":
    "They kill people for the gods? I kill a sea for nothing. There's a lesson there, and I don't fucking want it.",
  "The Neighbours": "They're fighting over a *spoon*. Oh, this is lovely. Can we stop?",
  "The Bleeding Edge": "So that's where it all goes. I've been pushing it *off* there?",
  Kopekiya: "They asked me to fill in a form. I filled it in. They want their desk back.",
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
  busy: "Try another evening.",
  walk: (island: string) => `Walk to ${island}`,
  letter: "A letter for Skathe",
  post: "Skathe's blessing came by post.",
  bar: "Talk to Skathe",
  home: "When are you coming home?",
  quiet: "The town is empty and silent. She looks terrified. She sleeps for four days.",
  party: "She joins the conga. It's a war dance.",
  nap: "She sleeps standing up.",
  picnic: "She eats the basket.",
  chair: "The deckchair",
  tan: "She's home in sandals, with a tan under the blue.",
  splash: "Skathe swam home. She's cross about the turnip.",
  smoke: "Smoke outside.",
  towels: "Did you bring your own towels?",
  agreement: "Skathe and Captain Sarnai approve of each other at once. It is a little alarming.",
  hum: "The Tenerai hum along.",
  captain: "Captain Sarnai hums along.",
  rock: "Low tide. Bare rocks!",
  coracle: "A coracle bumps the hull.",
  turn: "The tide turns. Skathe breaks off.",
  beach: "The tide turns at six and twelve. Skathe is slower after a charge.",
  closed: "Day Off. Your harbours and markets are shut today.",
  blue: "The hull is blue for good. So is a little of everybody aboard.",
  tonight: "Same again tonight.",
  after: "Three days later",
  town: "Last Call",
  you: "You",
};
