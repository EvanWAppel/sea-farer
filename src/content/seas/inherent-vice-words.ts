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
      "Eleven years, Dock. Nine feet from that desk to this one. I measured it. She's got brown hair. Did you know that? It goes all the way *round*.",
    open: "Still no sign of her. I walked the whole pier last night, and there was nobody on it but the rain and me, and the rain had somewhere to be. I can feel that I'm close. Dot? Dot, where's the... Huh. She must be at lunch.",
    arrest:
      "I had you, Dock. I had you cold, for everything. I had you for the *weather*. I bought a new pin. And you walked out through the one wall I hadn't thought of.",
  },
  Dot: {
    name: "Dot",
    portrait: "contacts/inherent-vice/dot.jpg",
    description: "Dot sits at her typewriter with a coffee, brown hair curled under her ears.",
    greeting: "He's in. He'll tell you he isn't. Milk?",
    closed: "It says Speck and Strake on the door now. He asked me what the Speck was for.",
    open: "I left him a note to say that I'd gone. He's filed it. I taught him how to file.",
    arrest: "That was kind of you. Nobody's ever confessed to get me out of a room before.",
  },
  Magnus: {
    name: "Magnus Ought",
    portrait: "contacts/inherent-vice/magnus.jpg",
    description: "Magnus Ought in a tiny green hat beside a camera and a street of false fronts.",
    greeting:
      "He strode towards the stranger, a colossus in a small hat. You! Can you walk from there to *there?* Not like that. Like a person.",
    closed:
      "I'm told that there was a *real* story, next door, the whole time. A woman, a veil, eleven years of coffee. I had the window open. I *heard* it. I've been shooting a door.",
    open: "Everybody's asking who the dame was. I've had three actresses in, all claiming it, all weeping. I said, leave it, darling. Never show them the back of the house.",
    arrest:
      "You broke out of my *jail?* I had that door made by a man who does *banks*. Nobody has ever gone round the back of my jail. Was it good? Were you *desperate?* Did anybody get it?",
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
  burned: "NINE TEMPLES GONE · Somebody in matches. Somebody *big* in matches.",
  kept: "TRAVELLERS STILL MISSING · They're not missing, Dock. They've been *recruited*.",
  shoes:
    "SHOES DEFINED · You control the shoe, you control the foot. I don't need to tell you what's on top of the foot.",
  drink: "BARTENDER LAST SEEN WEEPING · One drink. Two limes. What did she *know?*",
  bed: "AGENT DIES IN BED · Nobody dies in bed. Think about it. Who do you know that's died in bed?",
  edge: "EDGE: A STATEMENT · There's an *edge*, Dock. They don't want you asking what's holding it on.",
  coat: "COAT FOUND · It was on the hook for eleven years. Who leaves a coat for eleven years? Somebody in *coats*.",
  chin: "LORD'S CHIN IN QUESTION · It always comes back to the chin.",
  cork: "LIGHTHOUSE MISSING · You can't steal a lighthouse. So it left. So who'd it *meet?*",
  word: "SEA SAYS HELLO · Hello. Five letters. Count your fingers. Go on.",
  frunkle:
    "FREE FRUNKLE · He's the one at the top. He gives the orders, and his own people are giving him away for *nothing*.",
} as const;
export const confessions = [
  {
    name: "Coral Vermouth",
    portrait: "contacts/inherent-vice/coral.jpg",
    description: "Coral Vermouth in red satin leans on the piano at the Second Opinion.",
    says: "Coral Vermouth · At the piano",
    line: "All right! I can't sing! I open my mouth, and it's like a gate! It's Morris! He's under the stage! I pass him down a sandwich in the slow ones! He's been under the fucking stage for *nine years!* (From under the floor: \"Evening.\")",
  },
  {
    name: "Buck Lavish",
    portrait: "contacts/inherent-vice/buck.jpg",
    description: "Buck Lavish grins beside a blue door propped up on the set.",
    says: "Buck Lavish · By the door",
    line: "I sold the same house to eleven people! It was only a *door!* I sold some of them the *knocker!* There's a lady in Kopekiya who thinks she's got a *garden!* I told her it was round the back!",
  },
  {
    name: "Magnus Ought",
    portrait: "contacts/inherent-vice/magnus.jpg",
    description: "Magnus Ought in a tiny green hat beside a camera and a street of false fronts.",
    says: "Magnus Ought · By the window",
    line: "There is nothing in the camera. There has never been anything in the camera. It was so expensive, you see, and when I opened it up there was a sort of spring. I didn't want to *say*. I've made nine pictures.",
  },
  {
    name: "Fern",
    portrait: "contacts/inherent-vice/fern.jpg",
    description: "Fern peers over her glasses in wardrobe, three pins between her lips.",
    says: "Fern · By the coats",
    line: "I take the trousers in. Everybody's. A quarter of an inch a month. They think they're getting *fat*. They go without pudding. I've watched a grown man turn down a pie, and I've *smiled*.",
  },
  {
    name: "Walt",
    portrait: "contacts/inherent-vice/walt.jpg",
    description: "Walt stands at his door with a leaking bag of shopping.",
    says: "Walt · At the letterbox",
    line: "I've been using next door's letterbox. I haven't got a back to mine. They go straight through and blow down the beach. I did mean to tell them. It's only bills.",
  },
  {
    name: "Lucky Strake",
    portrait: "contacts/inherent-vice/lucky.jpg",
    description: "Lucky Strake leans over his desk by the telephone, hat tipped back.",
    says: "Lucky · At his desk",
    line: "Me? I thought about it, Dock. I don't rule out a man because I shave him. I followed myself for a week. I was clean. Lonely, but clean. I lost him at the pier.",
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
  "I said she had elbows in all the right places. She wrote it down.",
  "Brown hair, Dock. She had brown hair.",
  "Who said that?",
] as const;
export const words = {
  cross:
    "She crossed the street. She didn't know why. Maybe it was the heat. Maybe it was the other side of the fucking street. Morning, Dock.",
  name: "Sure it isn't, Dock.",
  men: '"He looked at the other man and thought, *what an arse*."\n"He heard that."\n"He knew he had."',
  milk: "\"Nobody's asked me what I'm thinking.\"\nShe goes to see about the milk.",
  policy:
    "Not covered: INHERENT VICE, being whatever was wrong with the thing before anybody touched it.",
  knees:
    "Milk's got it. Rope's got it. It means you can't sue anybody, because it was always going to go. I've got it in both fucking knees. I've got it in the heart, but they wouldn't put that in writing.",
  description: "'Brown hair, always there.' Could be fucking *anybody*.",
  button:
    "Eleven coins and a button. What kind of a dame pays in *buttons?* A dame who's run out of coins, and wants it done anyway. I was missing one, too. Somebody sewed it back on. This town, Dock.",
  letter:
    "Same as mine. It jumps. Every time there's an 'e' it goes up a little, like it's seen somebody it knows. Know what that means, two machines with the same jump? They've got to the *alphabet*.",
  ellipsis:
    "Mrs. Ellipsis. I looked it up. It means that there's something somebody isn't saying. Dot wrote that down for me.",
  coral:
    "She leaned on the piano like it owed her money. It did. What'll you have, Dock? It's gin. That's not a question either.",
  buck: "He had a smile you could park a boat in. Dock! Ever thought about *owning a door?*",
  fern: '"Mmf mm mmf." (She takes the pins out.) "She was a woman of few words. Arms up. Who\'s been feeding you?"',
  extras: '"Rhubarb."\n"Rhubarb."\n"I said to her, rhubarb."\n"You *didn\'t*."',
  walt: "It's a lovely street. Good neighbours. I only ever see them from the one side. Mr. Lavish said it was 'open plan'. I go in of an evening, and I shut the door, and I stand there. I don't like to fucking complain, but when it rains I get wet *indoors*. I'd like a wall. I'd like to hang something on it. And I've got to go round that street, you see, with my shopping, because it's the only way back to the front.",
  room: 'He goes in. He shuts the door. After a while he opens it again. "Sorry. I just wanted to come *out*."',
  pilot: (name: string) => `${name} waits at the pier pretending not to know you.`,
  pier: "He wasn't watching anybody. He was fishing. He was going to need a hook.",
  crowd:
    "One of the people in this room is the dame that hired me. Nobody leaves. Except for more chairs.",
  wrong: "I knew it. Not that. But I knew *something*. Who's next?",
  cup: "It breaks. It is the only sound that she has made all day.",
  kitchen: "Dot? Where do we keep the... Never mind, I'll find it. Have we got a *kitchen?*",
  landing:
    "I put a hat on, and I sat across from him for an hour. I told him that she was gone, and nobody had noticed. He said, 'That's terrible. What kind of a man?' And then he asked me to send in Dot.",
  wants: "I did know, when I bought the veil.",
  tell: [
    spoken(people.Lucky.name, '"She had legs that... Dot? Those are *your* legs."'),
    spoken(people.Dot.name, '"They go all the way down, Lucky."'),
  ].join("\n"),
  keep: '"Whoever she is, Dock, she\'s long gone."\n"Yes," says Dot, with her coat on. "I think so too."',
  closing:
    "There was nobody in the room but me and the hat stand. I said goodnight, Dot. It didn't say anything. It never does.",
  arrest:
    "All of it? The temples? The shoes? The *lighthouse?* Dock, I could kiss you. Put your hands out.",
  dawn: "There is a very solid door, with four locks. Behind you there is a beach.",
  found: "Speck and Strake. Dot's already found it. I'm here for the atmosphere.",
  bill: "To finding it: nine coins. To Mr. Strake, for describing it: no charge.",
  insight:
    "Dot, quietly: \"He says that it's the money. It isn't. He'd like somebody to ask about his boat.\"",
  along: "Dock! Small world. That's what *worries* me. You seen a dame? She had legs that...",
  barrel: '"All the way down?" says the barrel.',
  get: "See, *you* get it.",
  leaving: "Nice barrel. It had a look about it. The kind of barrel that makes good coffee.",
  song: "*Oh, they're followin' me, and I'm followin' them,* *and we've all gone twice round the block,* *and if nobody's drivin', then who's got the wheel?* *(Spoken) Don't look at me. I came in for a sandwich.*",
  case: "A dame in a veil came in late one night and gave the name of Mrs. Ellipsis. She paid cash, and hired him to find a missing woman. She wouldn't say who. She said that he ought to know. She never came back. So now there are two missing women. He asked Dot to take it all down. She did.",
  skeptic: "Everybody in this town is lying, probably.",
} as const;

export const places = {
  town: "A town with a great many signposts and no middle",
  street: "One long street of very handsome house fronts, held up from behind with planks",
  passer: "A passer-by",
  no: "That's not my name.",
  yes: "Morning.",
  coffee: "Dot brings you coffee.",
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
  milk: "Why don't you do it?",
  bar: "The Second Opinion",
  houses: "Lavish Homes",
  pier: "The pier",
  streetTalk: "In the street",
  wardrobe: "Wardrobe",
  backLot: "Behind the houses",
  sign: "On the back of a house front, where only the carpenters would see it.",
  clues: {
    letter:
      'The dame\'s letter was typed on a machine with a jumping "e". So is every bill that Lucky has ever sent.',
    description: "Brown hair. Always there.",
    fee: "Her fee was eleven coins and a button. The petty cash is short by eleven coins and a button.",
    file: "Mrs. Ellipsis. An ellipsis is three dots.",
    wardrobe:
      "The hat and the veil were lent out for one night. They came back ironed, and with a loose stitch mended. Lucky's coat is the only one in town with all its buttons.",
    wall: "One hand is behind it all. Lucky has drawn the hand. It is wearing your hat.",
  },
  shoot:
    "One of my sixty extras keeps ruining the shot by looking as if he means it. They walk down the street, round the back, and down the street again. Which one is it, Dock?",
  shopping: "Everybody else's shopping is painted wood. Walt's is real, and it is leaking.",
  door: "He bought a house from Buck Lavish six years ago. It is a door and two windows.",
  shot: "Magnus is delighted. It is the first time that anybody has come out of a door and looked as if they'd been somewhere.",
  bought: "Walt stands behind his door and doesn't mention it.",
  forced: "Magnus has a black eye and has it written into the picture.",
  invitation: "Lucky wants everybody in his office on Alibi.",
  meeting: "Call everyone in",
  leave: "Break up the meeting",
  later: "Later",
  again: "On the landing",
  next: "Go on",
  chairs: "There aren't enough chairs. Dot is pouring the coffee.",
  lucky: "Lucky",
  drop: "Dot drops the cup. Everybody looks at the cup.",
  cloth: "Lucky goes to find a cloth.",
  wait: "I've waited longer than that, Dock.",
  ask: "What do you want?",
  name: "Dot · By the coffee",
  jail: "Locked up on Motive. Dawn.",
  return: "Back to the office",
  buyer: "Find a buyer",
  part: "Find a part",
  contact: "Ask about the contact",
  looking: "Case Closed",
  visit: "Lucky comes alongside",
  food: "Lucky eats something.",
  front: "False front",
  fitted: "The false front is up.",
  gone: "You turned round. The false front is down.",
  about: "Painted canvas. From a distance they take you for somebody else until you turn round.",
  spy: "Half a mile astern, a grey boat.",
  fish: "They're fishing now.",
  lost: "We've lost the grey boat.",
  turn: "The Interchange. Six currents, all that hooting. Steer out through a gap.",
  crash: "Through the painted horizon. Rocks behind it.",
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
