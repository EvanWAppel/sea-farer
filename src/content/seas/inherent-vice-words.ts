import { spoken } from "../dialogue";
export const SEA = "Inherent Vice";
export const ALIBI = "Alibi";
export const MOTIVE = "Motive";
export const people = {
  Lucky: {
    name: "Lucky Strake",
    portrait: "contacts/inherent-vice/lucky.jpg",
    description: "Lucky Strake leans over his desk by the telephone, hat tipped back.",
    greeting:
      "They walked in like a bill I'd already paid. They had salt on their boots and somebody else's trouble in their hat. Sit down, Dock. I said that out loud, didn't I? I always fucking do.",
    closed:
      "It was Dot, Dock. Eleven years I looked for that dame, and she was nine feet away from me the whole time. I measured it, desk to desk. She's got brown hair. Did you know that? It goes all the way *round*.",
    open: "Still no sign of that dame. I walked the whole pier last night, and there was nobody on it but me and the rain, and the rain had somewhere to be. I'm close, though. I can feel it. Dot? Dot, where's the... Huh. She must still be at lunch.",
    arrest:
      "I had you, Dock. You'd confessed to everything. I had you down for the *weather*. I'd bought a new pin. And then you walked out of the back of the cell. Nobody told me it had a fucking back.",
  },
  Dot: {
    name: "Dot",
    portrait: "contacts/inherent-vice/dot.jpg",
    description: "Dot sits at her typewriter with a coffee, brown hair curled under her ears.",
    greeting: "He's in. He'll tell you he isn't. Milk?",
    closed:
      "It says Speck and Strake on the door now. That's me, Dot Speck. He asked me what the Speck was for.",
    open: "I left him a note to say that I'd gone to sea with you. He filed it without reading it. I taught him how to file.",
    arrest:
      "That was kind of you, Dock. I'd been pouring coffee for hours. Nobody's ever confessed to everything just to get me out of a meeting before.",
  },
  Magnus: {
    name: "Magnus Ought",
    portrait: "contacts/inherent-vice/magnus.jpg",
    description: "Magnus Ought in a tiny green hat beside a camera and a street of false fronts.",
    greeting:
      "He strode towards the stranger, a colossus in a small hat. You! I'm making a picture. Can you walk from there to *there?* No, not like that. Like a person.",
    closed:
      "I'm told that there was a *real* story on the next island, the whole time. A woman in a veil, and a detective who looked for her for eleven years while she brought him his coffee. And I had the camera pointing the other way, Dock. I was filming a door.",
    open: "Everybody's asking me who the dame in the veil was. I've had three actresses in, all weeping, all swearing that it was them. I said, leave it a mystery, darling. Never show them the back of the house.",
    arrest:
      "You broke out of my *jail?* I had that door made by a man who does banks! Nobody has ever thought of going round the back of it. Was it good, Dock? Were you desperate? Did anybody get it on film?",
  },
} as const;
export const portraits = {
  office: {
    portrait: "contacts/inherent-vice/office.jpg",
    description: "Lucky Strake and Dot at neighbouring desks in the light from the blinds.",
  },
  street: {
    portrait: "contacts/inherent-vice/street.jpg",
    description: "Two men pass in the street and look back at each other.",
  },
  room: {
    portrait: "contacts/inherent-vice/room.jpg",
    description: "Eight people crowd into Lucky’s office for coffee and questions.",
  },
  roomHurt: {
    portrait: "contacts/inherent-vice/room-hurt.jpg",
    description: "Eight people crowd into Lucky’s office. Magnus has a black eye.",
  },
  magnusHurt: {
    portrait: "contacts/inherent-vice/magnus-hurt.jpg",
    description: "Magnus Ought stands by his camera with a black eye.",
  },
} as const;
export const clippings = {
  burned:
    "NINE TEMPLES GONE · All nine, burned. So who does well out of that, Dock? Somebody in matches. Somebody *big* in matches.",
  kept: "TRAVELLERS STILL MISSING · They're not missing, Dock. They've been *recruited*.",
  shoes:
    "SHOES DEFINED · Somebody's decided what counts as a shoe. You control the shoe, you control the foot. I don't need to tell you what's on top of the foot.",
  drink:
    "BARTENDER LAST SEEN WEEPING · Over one drink, Dock. It had two limes in it. Nobody cries like that over limes. What did she *know?*",
  bed: "AGENT DIES IN BED · That's what they want you to think. Nobody dies in bed, Dock. You ask anybody who's done it.",
  edge: "EDGE: A STATEMENT · The world's got an *edge*, Dock, so they put out a statement. And there's not one fucking word in it about what's holding the thing on.",
  coat: "COAT FOUND · It was on the same hook for eleven years. Who can leave a coat that long, Dock? Somebody with *another* coat.",
  chin: "LORD'S CHIN IN QUESTION · You take any crime you like, Dock, and you follow it up, and up. Sooner or later you come to a chin.",
  cork: "LIGHTHOUSE MISSING · You can't steal a lighthouse, Dock. Where would you put it? So it left by itself. So who was it going to *meet?*",
  word: "SEA SAYS HELLO · Hello. That's five letters, Dock. Now count the fingers on your hand. Go on.",
  frunkle:
    "FREE FRUNKLE · That's on walls all over the disc. Frunkle's the one at the top, Dock. He gives the orders, and his own people are giving him away for *nothing*.",
} as const;
export const confessions = [
  {
    name: "Coral Vermouth",
    portrait: "contacts/inherent-vice/coral.jpg",
    description: "Coral Vermouth in red satin leans on the piano at the Second Opinion.",
    says: "Coral Vermouth · At the piano",
    line: "All right! I can't sing! When I open my mouth it sounds like a gate! It's Morris! He's under the stage, and he does the voice! I pass him down a sandwich in the slow ones! He's been under that fucking stage for *nine years!* (From under the floor: \"Evening.\")",
  },
  {
    name: "Buck Lavish",
    portrait: "contacts/inherent-vice/buck.jpg",
    description: "Buck Lavish grins beside a blue door propped up on the set.",
    says: "Buck Lavish · By the door",
    line: "I sold the same house to eleven people! It isn't even a house! It's a *door!* Two of them only got the knocker! There's a lady in Kopekiya who thinks she's got a garden! I told her it was round the back!",
  },
  {
    name: "Magnus Ought",
    portrait: "contacts/inherent-vice/magnus.jpg",
    description: "Magnus Ought in a tiny green hat beside a camera and a street of false fronts.",
    says: "Magnus Ought · By the window",
    line: "There is no film in the camera. There has never been any film in the camera. It was so expensive, you see, and when I opened it up there was only a sort of spring. I didn't like to *say*. I've made nine pictures.",
  },
  {
    name: "Fern",
    portrait: "contacts/inherent-vice/fern.jpg",
    description: "Fern peers over her glasses in wardrobe, three pins between her lips.",
    says: "Fern · By the coats",
    line: "I take in the trousers. Everybody's, a quarter of an inch a month. They all think they're getting fat, so they go without pudding. I've watched a grown man turn down a pie, and I *smiled*.",
  },
  {
    name: "Walt",
    portrait: "contacts/inherent-vice/walt.jpg",
    description: "Walt stands at his door with a leaking bag of shopping.",
    says: "Walt · At the letterbox",
    line: "I've been having my post sent next door. My house came without a back on it, you see. The letters went in at the front and straight off down the beach. I did mean to tell them next door. It's only bills. I think they've been paying them.",
  },
  {
    name: "Lucky Strake",
    portrait: "contacts/inherent-vice/lucky.jpg",
    description: "Lucky Strake leans over his desk by the telephone, hat tipped back.",
    says: "Lucky · At his desk",
    line: "Me? I thought about it, Dock. I shave that man every morning, but that doesn't mean I trust him. I followed myself for a week. I was clean. Lonely, but clean. Then I gave myself the slip at the pier.",
  },
  {
    name: "The man from the pier",
    portrait: "contacts/inherent-vice/pier.jpg",
    description: "The man on the pier glances sideways, his fishing line dangling without a hook.",
    says: "The man from the pier · By the stairs",
    line: '"I\'m not really fishing." Nobody asks him anything else.',
  },
] as const;
export const legs = [
  "She had legs that went all the way down...",
  "What does that mean?",
  "You know, she had them buttered kneecaps.",
  "What?",
  "She came in slow, like warm gravy?",
  "I'm still not getting it.",
  "She licks butterscotch!",
  "What is that?",
  "She had a walk like two hams in a hammock! I mean that nicely, Dock. They were *good* hams.",
  "Did you tell her that?",
  "I told her she had elbows in all the right places. She wrote it down.",
  "Brown hair, Dock. She had brown hair.",
  "Who said that?",
] as const;
export const words = {
  cross:
    "She crossed the street. She didn't know why. Maybe it was the heat. Maybe it was the other side of the fucking street. Morning, Dock.",
  name: "Sure it isn't, Dock.",
  men: '"He looked at the other man and thought, what an arse."\n"He heard that."\n"He knew he had."',
  milk: "\"Nobody's asked me what I'm thinking.\"\nShe goes to see about the milk.",
  policy:
    'In a frame on the office wall is an insurance policy. "Not covered: INHERENT VICE, being whatever was wrong with the thing before anybody touched it."',
  knees:
    "It means you can't sue anybody, Dock, because it was always going to go. Milk's got it. Rope's got it. I've got it in both fucking knees. I've got it in the heart, too, but they wouldn't put that in writing.",
  description:
    "Brown hair, always there. That could be fucking *anybody*, Dock. I've stopped every woman with brown hair on that pier, and not one of them was always there.",
  button:
    "Eleven coins and a button. What kind of a dame pays in *buttons?* One who's run out of coins, and wants the job done anyway. I'd lost a button off my own coat that week. Somebody sewed it back on, and I never found out who. This town, Dock.",
  letter:
    "It's the same as mine, Dock. Every time there's an 'e', it hops up a little, like it's seen somebody it knows. So that's two typewriters with the same jump. You know what that means? They've got to the *alphabet*.",
  ellipsis:
    "That's the name the dame gave me, Mrs. Ellipsis. I looked it up. It means that there's something somebody isn't saying. So that was no fucking help. Dot wrote it down for me anyway.",
  coral:
    "She leaned on the piano like it owed her money. It did. What'll you have, Dock? It's gin. It's always been gin. I only ask to be polite.",
  buck: "He had a smile you could park a boat in. Dock! Ever thought about *owning a door?* I've got a beautiful home for you over on Motive. Wait till you see the front of it.",
  fern: '"Mmf mm mmf." (She takes the pins out of her mouth.) "She was a woman of few words. Arms up, Dock. Those trousers look snug. Who\'s been feeding you?"',
  extras: '"Rhubarb."\n"Rhubarb."\n"I said to her, rhubarb."\n"You *didn\'t*."',
  walt: "It's a lovely street. Good neighbours, though I only ever see them from the one side. I go in of an evening, and I shut the door, and I stand there. It was sold to me as 'open plan'. I don't like to fucking complain, Dock, but when it rains I get wet *indoors*. And the only way back to my front door is round that street, with my shopping, so I'm always in the gentleman's picture. If somebody built me a room, I'd stop in it. I'd like a wall. I'd like to hang something on it.",
  room: 'You build a room on to the back of Walt\'s front door. He goes in, and he shuts the door. After a while he opens it again. "Sorry, Dock. I just wanted to come *out*."',
  pilot: (name: string) =>
    `${name}, your pilot, is standing on the pier, pretending not to know you.`,
  pier: "He wasn't watching anybody. He was fishing. He was going to need a hook.",
  crowd:
    "One of the people in this room is the dame who hired me. Nobody leaves till we know which. Except to get more chairs. You've been all over this town, Dock. You tell me who she is, and it's yours.",
  wrong:
    "I knew it. Well, I didn't know *that*. But I knew there was something. It doesn't make them the dame, though. Who's next?",
  cup: "It smashes. It's the most noise that she's made in eleven years.",
  kitchen: "Dot? Where do we keep the... Never mind, I'll find it. Have we got a *kitchen?*",
  landing:
    "It was me, Dock. I was the dame, and I was the missing woman, too. I put on a hat and a veil and sat across from him for an hour. I told him somebody had gone, and nobody had noticed. He said, 'That's terrible. What kind of a man doesn't notice?' Then he asked me to send in Dot.",
  wants:
    "I did know, the night I borrowed the veil. I wanted him to look up and see who was sitting there. That was eleven years ago. Now I think I'd be just as happy on a boat. So tell him, Dock, or take me with you.",
  tell: [
    spoken(
      people.Lucky.name,
      '"The dame was Dot? She can\'t be, Dock. The dame had legs that... Hang on. Dot, those are *your* legs."',
    ),
    spoken(people.Dot.name, '"They go all the way down, Lucky."'),
  ].join("\n"),
  keep: 'Lucky comes back with a curtain. "Forget it, Dock. Whoever that dame was, she\'s long gone. You can have the town. I\'ve looked everywhere in it."\n"Yes," says Dot, who has her coat on and her bag packed. "I think so too."',
  closing:
    "Lucky, locking up for the night: \"There was nobody in the room but me and the hat stand. I said, 'Goodnight, Dot.' It didn't say anything. She never does.\"",
  arrest:
    "You did all of it? The temples? The shoes? The *lighthouse?* Dock, I could kiss you. Put your hands out.",
  dawn: "In front of you there is a very solid door, with four locks on it. Behind you there is a beach.",
  found: "Speck and Strake. Dot's already found it. I'm here for the atmosphere.",
  bill: "A bill from Speck and Strake. To finding it: nine coins. To Mr. Strake, for describing it: no charge.",
  insight:
    "Dot, quietly: \"They'll tell you it's the money, Dock. It hardly ever is. Most of them would only like somebody to ask about their boat. I'll tell you what each of them is really after.\"",
  along:
    "Dock! Small world. That's what *worries* me. I'm still after that dame in the veil. You seen her? She had legs that...",
  barrel: '"All the way down?" says the barrel.',
  get: "You see, Dock? That barrel fucking *gets* it.",
  leaving:
    "Nice barrel. It's got a look about it, Dock. It's the kind of barrel that makes good coffee.",
  song: "*Oh, they're followin' me, and I'm followin' them,* *and we've all gone twice round the block,* *and if nobody's drivin', then who's got the wheel?* *(Spoken) Don't look at me. I came in for a sandwich.*",
  case: "A dame in a veil came in late one night, eleven years ago. She said her name was Mrs. Ellipsis. She paid cash, and she hired me to find a missing woman. I said, who is she? She wouldn't tell me. She said I ought to know. Then she walked out, and nobody ever saw her again. So that made two missing women. I had Dot take it all down. Look at anything you like, Dock. I just want to know who that dame was.",
  skeptic: "You're a Skeptic now, so you can tell that everybody in this town is lying. Probably.",
} as const;

export const places = {
  town: "A hot, hazy town with a great many signposts and no middle. Up some stairs is Lucky Strake, private detective",
  street: "One long street of very handsome house fronts, held up from behind with planks",
  passer: "A passer-by",
  no: "That's not my name.",
  yes: "Morning.",
  coffee: "His secretary, Dot, brings you coffee.",
  partners: "Speck and Strake",
  office: "Lucky's office",
  file: "The case file",
  case: "The case",
  letter: "The letter",
  description: "The description",
  fee: "Petty cash",
  policy: "Insurance",
  wall: "The wall",
  legs: "Describe her",
  desk: "The next desk",
  aboard: "Dot aboard",
  back: "Back",
  milk: "What are you thinking, Dot?",
  bar: "The Second Opinion",
  houses: "Lavish Homes",
  pier: "The pier",
  streetTalk: "In the street",
  wardrobe: "Wardrobe",
  backLot: "Behind the houses",
  sign: "Somebody has painted something on the back of a house front, where only the carpenters would see it.",
  clues: {
    letter:
      'The dame left a typed letter. Every time there\'s an "e" in it, the "e" jumps up above the line. It does that on every bill that Lucky has ever sent, too.',
    description:
      'The dame wrote down a description of the missing woman. This is all of it: "Brown hair. Always there."',
    fee: "The dame's fee was eleven coins and a button. They're in an envelope. Lucky's petty cash tin is short by eleven coins and a button.",
    file: "The name on the front of the file is Mrs. Ellipsis. An ellipsis is three dots.",
    wardrobe:
      'The wardrobe book says, "Hat and veil, lent for one night. Came back ironed, with a loose stitch mended." Fern says that Lucky\'s coat is the only one in town with all its buttons.',
    wall: "Lucky has pinned newspaper clippings all over one wall. He says that there's one hand behind all of it. He's drawn the hand. It's wearing your hat.",
  },
  shoot:
    "I have sixty extras, Dock. All they have to do is walk down the street, go round the back, and walk down the street again. But somebody keeps ruining my shot. He looks as if he *means* it. Find out which one he is, and get him to stop, and the island's yours.",
  shopping:
    "The extras walk past with their shopping, and all of it is painted wood. Then a man goes by with real shopping, and it's leaking. He goes in at the last door on the left.",
  door: "This is Walt. He isn't an extra. Six years ago he bought this house from Buck Lavish. It's a door and two windows.",
  shot: "Magnus is delighted with Walt. It's the first time that anybody in one of his pictures has come out of a door and looked as if they'd been somewhere.",
  bought:
    "A man called Walt is standing behind one of the house fronts, out in the open. He bought it as a house. He doesn't like to mention it.",
  forced:
    "Magnus has a black eye from when you took the island. He's had it written into the picture.",
  invitation:
    "Lucky says that he's this close to finding the dame in the veil. He wants everybody in his office on Alibi.",
  meeting: "Call everyone in",
  leave: "Break up the meeting",
  later: "Later",
  again: "On the landing",
  next: "Go on",
  chairs:
    "Everybody you've met on both islands is in Lucky's office. There aren't enough chairs. Dot is pouring the coffee.",
  lucky: "Lucky",
  drop: "Dot drops the cup. Everybody looks at the cup. Nobody looks at Dot.",
  cloth:
    "Lucky goes to find a cloth, so you and Dot have a minute to yourselves out on the landing.",
  wait: "Take your time, Dock. I've waited eleven years. I can wait till you've had a think.",
  ask: "What do you want?",
  name: "Dot · By the coffee",
  jail: "Dawn. Lucky has had you locked up all night in a cell on Motive.",
  return: "Back to the office",
  buyer: "Find a buyer",
  part: "Find a part",
  contact: "Ask about the contact",
  looking: "Case Closed",
  visit:
    "Lucky Strake comes alongside in a small boat and climbs aboard. Dot gets behind a barrel.",
  food: "Lucky eats something out of your stores, and goes.",
  front: "False front",
  fitted: "The false front is up. From a distance, we're somebody else.",
  gone: "We turned round, and now everybody's seen the back of it. The false front is down.",
  about:
    "A painted canvas that hangs over the side of your ship. From a distance, they take you for somebody else. It works until you turn round.",
  spy: "There's a grey boat half a mile behind us. It's been there all day.",
  fish: "We turned round to have a look at the grey boat, and now they're all fishing.",
  lost: "We've lost the grey boat in the crowd.",
  turn: "This is the Interchange. Six currents cross here, and we'll go round and round until we steer out through a gap. Some of these poor bastards have been on it for years.",
  crash:
    "That wasn't the horizon. It was a painting of the fucking horizon, with rocks behind it. There's a hole in it now, the shape of us.",
  hq: "Headquarters · Sandwich shop",
};
export const passer = {
  name: places.passer,
  portrait: "contacts/inherent-vice/passer.jpg",
  description: "A passer-by in a yellow dress looks back as she crosses the street.",
};
export const rules = {
  timber: 8,
  level: 7,
  price: 180,
  wage: 3,
  bill: 9,
  days: 3,
  delay: 0.02,
  bite: 1,
  discount: 0.03,
  tail: 0.5,
  sight: 1.6,
  close: 180,
  about: 0.75,
  outward: 0.5,
  circle: { clear: 24, x: -950, y: 0, radius: 370, seconds: 15, lanes: 6, gap: 0.18 },
  canvas: { x: 950, y: 0, width: 520, depth: 90, damage: 12, tear: 38 },
  blinds: { gap: 44, shade: 11, alpha: 0.15 },
  detail: 0.12,
};

// Only the words each speaker narrates aloud.
export const narrated = [
  people.Lucky.greeting.split(" Sit down")[0],
  people.Magnus.greeting.split(" You!")[0],
  words.cross.split(" Morning")[0],
  words.coral.split(" What'll")[0],
  words.buck.split(" Dock!")[0],
  ...words.men.split("\n"),
  words.pier,
  "She was a woman of few words.",
].filter((s): s is string => !!s);

export const pictures = {
  room: {
    path: "outcomes/inherent-vice/walt.jpg",
    description: "Walt smiles as he comes out of his new room, his shopping on a chair behind him.",
  },
  partners: {
    path: "outcomes/inherent-vice/partners.jpg",
    description: "Dot points to a button on their desk and Lucky stares at her in surprise.",
  },
  coat: {
    path: "outcomes/inherent-vice/coat.jpg",
    description: "Dot walks out in her blue coat while Lucky looks the other way.",
  },
};

export const verdicts = [
  { says: "Tell him", as: "closed", after: words.tell, unseen: true, picture: pictures.partners },
  { says: "Keep her secret", as: "open", after: words.keep, unseen: true, picture: pictures.coat },
] as const;
