import { spoken } from "../dialogue";
export const SEA = "Fixing To";
export const OURS = "Ours",
  THEIRS = "Theirs";
export const harlan = "Harlan Boon",
  purl = "Purl Tansy",
  odalee = "Odalee Crisp",
  tiny = "Tiny Mabry",
  dwight = "Dwight Pickett";
export const porchFaces = [
  {
    name: harlan,
    portrait: "contacts/fixing-to/harlan.jpg",
    description: "Harlan Boon leans forward in a rocking chair beside the roped-off flag.",
  },
  {
    name: odalee,
    portrait: "contacts/fixing-to/odalee.jpg",
    description: "Odalee Crisp sings as she sews a tiny porch onto a gold flag.",
  },
  {
    name: tiny,
    portrait: "contacts/fixing-to/tiny.jpg",
    description: "Tiny Mabry in a stained apron beside the barbecue pit and a small dog.",
  },
  {
    name: dwight,
    portrait: "contacts/fixing-to/dwight.jpg",
    description: "Dwight Pickett holds a drink by the four steps still above water.",
  },
  {
    name: purl,
    portrait: "contacts/fixing-to/purl.jpg",
    description: "Purl Tansy rocks with her ledger on her lap and oil cans along the rail.",
  },
];
export const standingPurl = {
  name: purl,
  portrait: "contacts/fixing-to/purl-hurt.jpg",
  description: "Purl Tansy stands beside the broken chair with a splinter in her bandaged hand.",
};
export const minePicture = {
  path: "outcomes/fixing-to/mine.jpg",
  description:
    "Purl gives you a sideways look as Harlan and the Presidents belt out the anthem above the nine steps.",
};
export const nobodyPicture = {
  path: "outcomes/fixing-to/nobody.jpg",
  description:
    "Purl smiles as Harlan leans back in his rocker and the Presidents hum under their quilts.",
};
export function porchFace(name: string) {
  const person = porchFaces.find((face) => face.name === name);
  if (!person) throw Error(`Missing porch portrait for ${name}`);
  return person;
}
export const ledger = [
  ["Harlan Boon", "Cover it with something nice", "Got a flag. Can't get at the hole now"],
  ["Harlan Boon", "Everybody stand at the other end", "Other end went down"],
  ["Odalee Crisp", "Sing at it", "It was not moved"],
  ["Harlan Boon", "Move the piano", "No more piano"],
  ["Tiny Mabry", "Gravy", "Warm for an hour. Ducks came"],
  ["Harlan Boon", "Bail it", "Good idea. He had them bail it into the yard. The yard is the porch"],
  ["Dwight Pickett", "Hold my drink", "I don't care to write it down"],
  [
    "Harlan Boon",
    "Make a smaller hole, to bring the average down",
    "Two holes. Took him a month to put that one back",
  ],
  [
    "Emmett Tansy",
    "Might be we're on the wrong side of it",
    "Nobody asked him what he meant. I didn't either",
  ],
  ["Harlan Boon", "Tell it who it's dealing with", "Told it"],
] as const;
export const attempts = [
  [
    "Nail a board over it.",
    "It takes nine nails. Now there are ten holes, and nine of them are nail holes.",
  ],
  ["Pump it out.", "It pumps beautifully. The hose is hanging down the hole."],
  [
    "Throw everything heavy overboard.",
    "Everybody agrees at once, and everybody throws somebody else's. There is a fight about a dresser.",
  ],
] as const;
export const answers = [
  [
    "Yes.",
    "Well, then. You're one up on everybody I ever wrote down.",
    '"Mm-hm." She rocks. It squeaks.',
  ],
  [
    "No.",
    "You did, though. I heard you did. Don't be so quick to take the blame, it's only another way of being the one.",
    "No. Nobody does. It isn't wicked. You only ever find out you were right from the outside.",
  ],
  [
    "I don't know.",
    "It's all right not to count them. Somebody over there will have.",
    "That's a start. That's how all the good ones in this book begin. There's one.",
  ],
] as const;
export const why = [
  [
    "I'm not writing this part. I'd only like to know. Why'd you tell them it was yours?",
    "It partly was.",
    "They wanted it to be somebody's.",
    "I liked how it felt.",
  ],
  [
    "I'm not writing this part. I'd only like to know. You could have had a statue. Why didn't you take it?",
    "It was true.",
    "I've got enough islands with my name on.",
    "I don't know.",
  ],
] as const;
export const second = [
  [
    "I've been telling folks what you'd do. There was a leak in the wash house, and I said, the captain would hit it. So we hit it. We've not got a wash house. Now, I'm not saying that you were wrong. I'd never say that. I only wondered, when you said hit it, how *hard* did you mean?",
    "My grandson asked me what makes the fireflies go. He's nine. And I felt it all come up, I had three answers stood there in a line with their hats on. And I said, I don't know, bud. And he said, *me neither*, just as pleased as anything, and he got in my lap. ...Do you know, by any chance? About the fireflies?",
  ],
  [
    "I've started a new book. It's all you. 'The captain says.' I've had to rule a fourth column, for whether you ever did. I don't suppose you'd go over there and tell them you don't know something. It needn't be much. It could be the time.",
    "They took their plates back. I miss them, in a way. And that grandson of Harlan's sits here in the afternoons, and he heard the chair, and I saw him look at it, and I thought, here we go. And he said, 'It sounds like a duck.' Forty years. It *does*. It sounds like a fucking duck.",
  ],
  [
    "I've done your face ninety times and I can't get the eyes. They come out certain. Would you look at me a minute? ...No. That's what I thought. I'll leave them certain.",
    "I'd like to see a place. I've sung about this being the best one since I was four. I thought I'd go and look at some others, and come back, and see. Is there somewhere with a *short* song?",
  ],
] as const;
export const W = {
  next: "Go on",
  situation: "Ask about the situation",
  lent: "Lent the ledger",
  let: "Let them fix it",
  warn: "“She's meant to do that,” or keep moving.",
  edge: "The Bleeding Edge",
  seek: "Ask Harlan, Odalee, Tiny and Purl what they know.",
  ours: "A front porch the size of a town, low in the water, with a great many flags",
  theirs: "A very small porch with one chair on it",
  steps:
    "Dwight Pickett, President, who is holding his own drink and has a hand free. There used to be nine steps above the water. There are four.",
  seat: "Harlan, and 212 rocking chairs. In the middle of the floor is a flag, lying very flat, with a rope round it. It is a bit damp.",
  room: "Odalee Crisp, President, who sews the flags and leads the anthem",
  pit: "Tiny Mabry, President, who runs the barbecue, and is not tiny",
  porch: "Purl, her chair, and the ledger",
  quiet: "Every rocking chair stops.",
  mine: 'The relief is enormous. Somebody has the answer after all. By evening there is a flag with the player\'s face on it, and by morning there are ninety. Everybody has a solution again, and every one of them starts "The captain always says". The captain never said any of it.',
  nobody:
    "Odalee puts her needle down. The flags come in, a few at a time, and are made into quilts, because it turns out that everybody was cold. The anthem goes down to one verse, and most of that is humming. Meetings start with somebody saying what they don't know, and are much shorter.",
  firstH:
    "Welcome to Ours! Greatest country on the disc, and I've never needed to see another one to know it. Harlan Boon, President. Mind the flag. Walk round it. No, *round* it. That's not a wet patch, that's a shine. Now, what's your trouble? You don't have to tell me. I've already got the answer, I'm only waiting on you to catch up.",
  helloH: "There they are! Sit down. Whatever it is, I've fixed it.",
  solution:
    "There's no hole. Who said a hole? There's a *situation*, and I've had it under control for thirty-one years. Tuesday I'm fixing to jack up the whole north end with a mule.",
  louder:
    "Won't *work?* It was good enough for the last hundred and eleven! Odalee! Bring me a flag! A fucking *big* one!",
  page: "That's right, the piano. That was a good one. ...Go on. ...That was mostly the weather. ...How many more have you got there? ...Did I do the average twice?",
  mouth:
    "He opens his mouth. He looks at the rope, and the flag, and the wet patch. He shuts it again.",
  neither: "Well, hell. Me neither.",
  daddy:
    "My daddy asked me what to do about the boat. I was nine. I didn't know, and he looked at me. I've been answering that man for fifty-one years.",
  hole: "It's four foot two by three. It's shaped like a boot. I go down there nights and put my arm in, up to here. I don't know why. I think I just wanted to be the one that was holding it. My shoulder's fucked.",
  toldMine:
    "Well, there it is! I *knew* it was somebody's. Did I not say? I said, that captain's got the look of a person with an answer. God, that's better. I could sleep for a week.",
  toldNobody:
    '"Nobody\'s. Huh. So nobody has to have the next one, either." He sits down. It is the first time the player has seen him use the back of the chair.',
  mineH: "The captain! What's the answer? Don't tell me the question, it only slows you down.",
  nobodyH: "Sit down a minute. I haven't got anything to tell you. Isn't that nice?",
  firstP:
    "You'll be from over there. No? Then you'll have been told about me. I'm the enemy. They come by Sundays and shout, and then they ask if I've any sugar. Mind that chair, it squeaks. Everybody tells me.",
  helloP: "Evening. It's always evening. Is that an oil can behind your back?",
  thanks:
    "Oh, now. Listen to that. Not a sound. Aren't you clever. Thank you. No, I'm all right, I'll just sit still a while.",
  salt: "It's come back, I'm afraid. I had to rub the salt in with a spoon. I don't say it to be rude. You put your can there with the others.",
  emmett:
    "You don't want to know what's wrong with it? Well. ...That was Emmett's chair. Forty years he sat there and it went like that, out and back, and I used to say, Emmett, will you *please* see to that damn chair. And he'd say, I'm fixing to. He'd been gone nine days, and some fella came by with a can and did it in a minute. I never heard anything so quiet.",
  lend: "Take it over, if you think they'd like to know. I never hid it. I've had it open on that rail for thirty-one years, and not one of them ever asked me what was in the third column.",
  honey: "Oh, honey, I've got no idea. I just wrote it down.",
  plates:
    "I don't know a thing about holes. I know where your plates go. They come out just there, by the post, every time, and a little to the left when it's cold. I've a full set. I keep meaning to send them back.",
  under:
    "From *underneath*. 'Might be we're on the wrong side of it.' He said it at supper, and I wrote it down, and I said, pass the beans. ...Well, Emmett. You could have said it twice.",
  mineP:
    "They've a picture of you on the wash house now. It's a good nose. Sit down, if you're allowed.",
  nobodyP: "They had me over Sunday. Nobody shouted. I didn't know where to look.",
  anthem:
    "Stand up straight, we're about to do the anthem. We're always about to do the anthem. Which verse do you want? That was a courtesy, you're getting all of them.",
  pride:
    "\"Heavy? It's *pride*, sugar. It's supposed to weigh something.\" She doesn't look up from the needle.",
  weigh:
    "Eleven pounds dry, a flag. Thirty wet. I weigh them. I have weighed every one I ever made, and I can count steps as well as anybody, and every time that man hollered for another I thought, somebody's bound to say something. And it was going to have to be me. So I sewed the fucking thing and sang over the top of it.",
  sail: "That big one's not a flag. It's got reef points. I've been sewing little porches over them since I was a girl. It was the sail we came here on. I suppose somebody got here and was so pleased that they saluted it.",
  rhyme: "Forty-one verses. What rhymes with you? Don't help me.",
  six: "Then I don't have to rhyme it. Do you know, I haven't liked that song since verse six.",
  mustard:
    "Before you say one word to me: is it vinegar or is it mustard? Careful. I've had brothers leave this porch.",
  wrong: "*Wrong*. Get out. Here, take a plate.",
  tongue:
    "I can't taste it. I haven't tasted a thing since I burned my tongue in the big cook-off. I ask the dog. Twenty-two years I've been telling folks they're wrong about sauce, and I've been going by the dog's fucking *face*.",
  kelp: "There was one sauce I got a flicker off. Somebody brought me a jar from The Bleeding Edge. Kelp. The dog left the country. And I stood there behind the pit and I *cried*, because there it was. It was horrible. I had two bowls.",
  lastJar:
    "There isn't any more? None? Then that's the last jar on the disc, on that shelf, behind the mustard. Don't tell them it's there. I don't know who I'd be.",
  kitchens: "Would you write to her? Don't say it's from me. Say you know a man with a dog.",
  wool: "Wool and drippings. Look at this apron. I've boiled it, I've beat it, I've had it out in a storm, and water's never once got into it. I thought that was a thing wrong with me.",
  band: "A band strikes up. It has been waiting. It plays all forty verses, and the player may walk about during them.",
  nine: "There is no better anthem / Than the one you're hearing now, / And if you know a better one / You're wrong, and this is how:",
  thirtyOne:
    "'Twas woven by the fireflies / From starlight and from dew, / And never was a bedsheet, / Or a thing the wind blew through.",
  one: "We came here in a boat, I think. / It's nice when it's not raining. / Hm hm hm hm, hm hm hm hm, / I don't know the next bit.",
  passing: '"Mr. President."\n"Mr. President."',
  sign: "THERE IS NOTHING UNDER THIS FLAG. DO NOT LOOK. DO NOT LEAN.",
  enemy: "Her. Over there. In the cardigan.",
  take: 'He takes it with both hands. "I got you," he says. "Go on. I got you."',
  holeTwo:
    "It is a very good hole. The water comes in through it at once. There is a standing ovation, and somebody is crying, and a flag is already on its way.",
  log: "Drilled a second hole, to let the water out. It was very well received.",
  first: "There you are! You went off without it. I didn't drink any.",
  second: "I had a *bit*. It was getting warm. I topped it up. I don't know with what.",
  later: '"I got you," he says, and holds it up, and the crowd goes round him.',
  return:
    '"Oh. Right. Well, there you go." He looks at his hands. "I don\'t know what I do now." He says it quite cheerfully.',

  description:
    "Blue calico at dusk. Fireflies. The wake is stitched in white. Every failed solution adds a patch.",
  porchFlag: "The flag shows Ours, with a flag on it.",
  loud: "Loud, probably",
  right: "Right, probably",
  skeptic: "Skeptic",
  sit: "Sit down",
  oil: "Oil it",
  fixes: ["Sand it down", "Build her a new one"],
  clues:
    "Her rocking chair squeaks, horribly, once each way. Eleven oil cans stand in a row along her rail, all full but for a drop, from eleven visitors. There is a jar of salt by the chair. And when it squeaks, she smiles.",
  again: "Tuesday. There is a twelfth can on the rail. She rocks. It squeaks.",
  still: "The sun doesn't go down. You watch it not go down.",
  bought:
    "She takes the money, counts it, and asks for one thing in writing: nobody is to touch the chair. The ledger comes with the island.",
  force:
    "There is nobody there to fight. The crew breaks the chair getting off the boat. Purl stands with a splinter in a bandaged hand. One new row in the ledger. [character name] · Theirs · Took it.",
  grudge: "I'd offer you a seat.",
  board: "Give her a board that squeaks. Your ship will be a little slower.",
  amends:
    'She rocks on it twice, and listens. "That\'s not him," she says. "It\'s near, though. It\'s in the next room."',
  book: "Read Purl's ledger",
  heading: "Thirty-one years · Harlan Boon, 112 rows · Who · What · What happened",
  took: "Took it",
  captain: "Captain",
  fixed: "Quiet until Tuesday",
  failed: "Another step under water",
  cheer: "They cheer. The hole gets bigger.",
  wet: "Wet shoes.",
  stepCount: (n: number) => `Front steps above water · ${n} of 9`,
  agree: "Agree",
  disagree: "It won't work",
  last: "Ask how the last one went",
  fine: "It went fine.",
  delighted: "They're delighted. They try it.",
  flag: "Another flag goes up.",
  heavy: "Flags are heavy",
  vinegar: "Vinegar",
  mustardAnswer: "Mustard",
  askEnemy: "Who's the enemy?",
  stepsLabel: "Front steps",
  seatLabel: "Seat of Government",
  roomLabel: "Flag room",
  pitLabel: "The pit",
  meeting: "All 212 Presidents are on the porch, rocking. Harlan has number 113 ready.",
  read: "Read Harlan his page",
  laugh: "It takes some time. People laugh at first, and then they don't.",
  question: "You've always got the solution. How often was it the best one?",
  chairs: "Two hundred and eleven people turn their chairs round.",
  ask: "All right. What would *you* do?",
  unknown: "I don't know.",
  water:
    "Every rocking chair stops. It is quiet enough to hear the water under the floor. Nobody on Ours has ever heard it before.",
  onions:
    "Bernard went ashore for onions and came back with nine recipes, each of which is the only one.",
  bernard: spoken("Bernard", "I've never heard you say that before. I thought you were poorly."),
  askH: "Ask Harlan",
  askP: "Ask Purl",
  askT: "Ask Tiny",
  askO: "Ask Odalee",
  piano: "She has a very good piano.",
  rope: "Take the rope",
  ropeHint:
    "Sail slowly half a turn turnwise round Ours. Keep close to the porch. The water runs towards Theirs.",
  watch: "Everybody else lies on their stomachs and watches through the boards.",
  snag: "The flag has snagged. Take the rope again at Ours.",
  lift: "It slides along, and stops, and the sea pushes it up into the hole like a hand. Carved on the underside of the porch: FREE FRUNKLE.",
  nineSteps:
    "The steps come back up, one at a time, all nine, with weed on them. Nobody cheers. They don't know who to cheer for.",
  whose: "Whose idea was it?",
  looks: "Harlan looks at your face.",
  mineLabel: "Mine.",
  nobodyLabel: "Nobody's.",
  invitation: "The Presidents are meeting on Ours.",
  back: "Emmett used to say there's folks who fix a thing and folks who go back Thursday and see if it's still fixed. Who was that last one of yours? [Contact], on [island]. You saw to that, I heard. Did you ever go back and look?",
  never: "Did you ever fix one? Not buy it. *Fix* it.",
  mm: "Mm-hm.",
  yes: "Yes.",
  no: "No.",
  letter:
    "Is it true they've a song with forty verses? We've only the one, and George starts too high.",
  post: ["Tell her straight", "Leave something out", "It was nice."],
  visitors:
    "Eleven Presidents have come to see where you're from. They've put up a flag. Clara thinks that it's bunting.",
  soup: "A Mr. Boon came by. He asked me how I make soup, and then he *listened*. It took all afternoon. Nobody's ever wanted to know about the carrots.",
  drink: "HOLD MY DRINK",
  accept: "Take the drink",
  keep: "Leave it with Dwight",
  news: "The captain always says",
  rumour: "The captain always says, hit it.",
  stranger: "You're the one who didn't know. How do you tell when it's fixed?",
  doubt: "Never in Doubt",
  correct: "I Stand Corrected",
  declare: "Declare it solved",
  believed: "Well, that settles it. Thank you.",
  returned: "I'm sorry. It's come back worse. We can't send you anything till it's fixed.",
  doesDoubt:
    "Declare one island problem solved per sea. It comes back worse and stops trade until you settle it.",
  doesCorrect: "Take back one answer per sea. They remember both.",
  change: (was: string, next: string) => `Take back “${was}” · ${next}`,
  remember: (was: string, next: string) =>
    `You said “${was}” before. Now it's “${next}”. I'm glad you came back.`,
  patch: "Odalee's patch",
  about: "Quilted wool and Tiny's drippings. Slows a leak once, on any hull.",
  fitted: "Odalee's patch is aboard.",
  using: "Odalee's patch is slowing the leak.",
  boat: "Citizens are rowing out with tools. Keep moving.",
  meant: "She's meant to do that",
  fixedShip: "They've fixed the rudder. It won't turn. The crew are putting it back.",
  permission: "Would you like us to fix that?",
  cannon: "Salute coming. Get clear of the cannon.",
  empty: "They check the cannon and take the ball out.",
  hit: "The salute hits the ship.",
  furniture: "A dresser just under the water.",
  bump: "The hull hits the dresser.",
};
export const rules = {
  steps: 4,
  restored: 9,
  boardSpeed: 0.96,
  ropeSpeed: 90,
  slack: 300,
  turn: 0.5,
  backtrack: 0.35,
  patchLevel: 5,
  patchCoin: 160,
  leak: 0.2,
  patchDays: 1,
  slow: 15,
  approach: 4,
  repairs: 6,
  salute: 3,
  cooldown: 30,
  range: 900,
  blast: 150,
  shot: 12,
  dresserX: -800,
  dresserY: 250,
  collision: 65,
  warning: 280,
  damage: 6,
  returnDays: 1,
  extra: 50,
  verseSeconds: 2,
  verses: 40,
  sung: { 9: W.nine, 31: W.thirtyOne } as Record<number, string>,
};

export const cloth = {
  thread: "#fff2c9",
  ink: "#27345e",
  fly: "#ffed80",
  porch: "#e7bc83",
  rail: "#824958",
  blues: ["#4d80a4", "#525a92", "#315984"],
  prints: ["#d88170", "#98b87a", "#dbb657"],
  width: 320,
  spacing: 170,
  patch: 82,
  stitch: 6,
  glow: 1.6,
  limit: 90,
};
