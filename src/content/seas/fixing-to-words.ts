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
  [
    "Harlan Boon",
    "Cover it with something nice",
    "Covered it with a flag. Can't get at the hole now",
  ],
  ["Harlan Boon", "Everybody stand at the other end", "Other end went down"],
  ["Odalee Crisp", "Sing at it", "It was not moved"],
  ["Harlan Boon", "Move the piano", "No more piano"],
  ["Tiny Mabry", "Gravy", "Warm for an hour. Ducks came"],
  ["Harlan Boon", "Bail it", "Good idea. He had them bail it into the yard. The yard is the porch"],
  ["Dwight Pickett", "Hold my drink", "I don't care to write it down"],
  [
    "Harlan Boon",
    "Make a smaller hole, to bring the average down",
    "Now there were two holes. Took him a month to fill that one in",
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
  [
    "Pump it out.",
    "The pump works beautifully. It sends the water down the hose. The hose is hanging down the hole.",
  ],
  [
    "Throw everything heavy overboard.",
    "Everybody agrees at once, and throws something that belongs to somebody else. There is a fight about a dresser.",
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
    "You did, though. I heard you did. Don't be so quick to take the blame. It's only another way of making it all about you.",
    "No. Nobody does. It isn't wicked. But if you never go back, all you know is that it was fixed when you left.",
  ],
  [
    "I don't know.",
    "You did, I heard. It's all right to lose count of who you've been back to. Somebody over there will have kept it.",
    "That's a start. All the good rows in my ledger begin with somebody not being sure. There's one.",
  ],
] as const;
export const why = [
  [
    "I'm not writing this down. I'd only like to know. Why'd you tell them the idea was yours?",
    "It partly was.",
    "They wanted it to be somebody's.",
    "I liked how it felt.",
  ],
  [
    "I'm not writing this down. I'd only like to know. You could have had a statue, and you told them it was nobody's idea. Why'd you do that?",
    "It was true.",
    "I've got enough islands with my name on.",
    "I don't know.",
  ],
] as const;
export const second = [
  [
    "I've been telling folks what you'd do, whenever there's trouble. There was a leak in the wash house, and I said, the captain would hit it. So we hit it. We haven't got a wash house now. I'm not saying that you were wrong. I'd never say that. I only wondered, when you say hit it, how *hard* do you mean?",
    "My grandson asked me what makes the fireflies go. He's nine. And I felt it all come up, I had three answers stood there in a line with their hats on. And I said, I don't know, bud. And he said, *me neither*, just as pleased as anything, and he got in my lap. ...Do you know, by any chance? What makes the fireflies go?",
  ],
  [
    "I've started a new ledger, and it's all you. They do some fool thing, and they tell me, 'The captain always says.' I've had to rule a fourth column, for whether you ever did. I don't suppose you'd go over there and tell them you don't know something. It needn't be much. It could be the time.",
    "They came and took their plates back. I miss them, in a way. And that grandson of Harlan's sits here in the afternoons, and he heard the chair squeak, and I saw him look at it, and I thought, here we go, he'll want to fix it. And he said, 'It sounds like a duck.' Forty years I've listened to that chair. It *does*. It sounds like a fucking duck.",
  ],
  [
    "I've sewn your face on ninety flags, and I can't get the eyes right. They come out looking certain. Would you look at me a minute? ...No. You don't look certain at all. That's what I thought. I'll leave them how they are. Nobody here would salute the real ones.",
    "I'd like to see another country. I've sung about this being the best one since I was four, and I've never been to any of the others. I thought I'd go and look at some, and come back, and see. Is there somewhere with a *short* song?",
  ],
] as const;
export const W = {
  next: "Go on",
  situation: "Ask about the situation",
  lent: "Lent the ledger",
  let: "Let them fix it",
  warn: "Tell them “She's meant to do that,” or keep moving, and they'll leave your ship alone.",
  edge: "The Bleeding Edge",
  seek: "Nobody knows how to fix the hole, but everybody knows something. Ask Harlan, Odalee and Tiny what they know. Then ask Purl, over on Theirs.",
  ours: "A front porch the size of a town, low in the water, with a great many flags",
  theirs: "A very small porch with one chair on it",
  steps:
    "These are the front steps. Dwight Pickett, President, is holding his own drink and has a hand free. There used to be nine steps above the water. Now there are four.",
  seat: "Harlan sits among 212 rocking chairs. In the middle of the floor is a flag with a rope round it. It's lying very flat, and it's a bit damp. Nobody will say why.",
  room: "This is the flag room. Odalee Crisp, President, sews the flags and leads the anthem.",
  pit: "This is the barbecue pit. Tiny Mabry, President, runs it. He is not tiny.",
  porch: "Purl is on her porch, with her ledger.",
  quiet: "Every rocking chair stops.",
  mine: 'The relief is enormous. Somebody had the answer after all, and it was you. By evening there is a flag with your face on it, and by morning there are ninety. Everybody has a solution again, and every one of them starts "The captain always says". You never said any of it.',
  nobody:
    "Odalee puts her needle down. The flags come in, a few at a time, and are made into quilts, because it turns out that everybody was cold. The anthem goes down to one verse, and most of that is humming. Meetings now start with somebody saying what they don't know. They are much shorter.",
  firstH:
    "Welcome to Ours! Greatest country on the disc, and I've never needed to see another one to know it. Harlan Boon, President. We're all President. There's two hundred and twelve of us, and we take turns, and nobody's ever given it back. Mind the flag on the floor. Walk round it. No, *round* it. That's not a wet patch, that's a shine. Now, what's your trouble? You don't have to tell me. I've already got the answer, I'm only waiting on you to catch up.",
  helloH: "There they are! Sit down. Whatever it is, I've fixed it.",
  solution:
    "There's no hole under that flag. Who said a hole? There's a *situation*, and I've had it under control for thirty-one years. Tuesday I'm fixing to jack up the whole north end with a mule.",
  louder:
    "Won't *work?* I've had a hundred and eleven solutions before this one, and nobody ever complained! Odalee! Bring me a flag! A fucking big one!",
  page: "That's right, I moved the piano. That was a good one. ...Go on. ...Now, that was mostly the weather. ...How many more of mine have you got there? ...Did I really make a second hole?",
  mouth:
    "Harlan opens his mouth, and for once there's nothing in it. He looks at the rope, and the flag, and the wet patch. He shuts it again.",
  neither: "Well, hell. Me neither.",
  daddy:
    "My daddy asked me what to do about the boat. I was nine. I didn't know, and he looked at me. I've been answering that man for fifty-one years.",
  hole: "The hole's four foot two by three, and it's shaped like a boot. I get up at night, when everybody's asleep, and put my arm down it, up to here. I don't know why. I think I just wanted to be the one that was holding it. My shoulder's fucked.",
  toldMine:
    "Well, there it is! I *knew* it was somebody's idea. Did I not say? I said, that captain's got the look of a person with an answer. God, that's better. I've been up every night for years with that hole. I could sleep for a week.",
  toldNobody:
    '"Nobody\'s idea. Huh. So nobody has to have the next one, either." He sits down. It is the first time you have seen him use the back of the chair.',
  mineH: "The captain! What's the answer? Don't tell me the question, it only slows you down.",
  nobodyH: "Sit down a minute. I haven't got anything to tell you. Isn't that nice?",
  firstP:
    "You'll be from Ours, over there. No? Then they'll have told you about me. I'm the enemy. They row over on Sundays and shout at me, and then they ask if I've any sugar. Don't mind my chair, it squeaks. Everybody tells me.",
  helloP: "Evening. It's always evening. Is that an oil can behind your back?",
  thanks:
    "Oh, now. Listen to that. Not a sound out of it. Aren't you clever. Thank you. No, I'm all right, I'll just sit still a while.",
  salt: "The squeak's come back, I'm afraid. I had to rub the salt in with a spoon, and it took me until Tuesday. I don't say it to be rude. You put your can there with the others.",
  emmett:
    "You don't want to know what's wrong with it? Well. ...This was my husband's chair. Emmett's chair. Forty years he sat here and it went like that, out and back, and I used to say, Emmett, will you *please* see to that damn chair. And he'd say, I'm fixing to. He'd been gone nine days, and some fella came by with a can and did it in a minute. I never heard anything so quiet.",
  lend: "They've a hole in their floor, over on Ours. I've written down every solution anybody ever had for it, and what happened next. Take the ledger over, if you think they'd like to know. I never hid it. It's been open on that rail for thirty-one years, and not one of them ever asked me what was in the third column.",
  honey: "Oh, honey, I've got no idea. I just wrote it down.",
  plates:
    "I don't know a thing about holes. I know where your plates go. Whatever you all drop down that hole, the water carries it over here. It comes out just there, by the post, every time, and a little to the left when it's cold. I've a full set of plates now. I keep meaning to send them back.",
  under:
    "You put it on from *underneath*. That's what Emmett meant. 'Might be we're on the wrong side of it,' he said, at supper, and I wrote it down, and I said, pass the beans. ...Well, Emmett. You could have said it twice.",
  mineP:
    "They've sewn your face on ninety flags over there. I can see most of them from here. It's a good nose. Sit down, if they'll let you.",
  nobodyP: "They had me over to Ours on Sunday. Nobody shouted at me. I didn't know where to look.",
  anthem:
    "Stand up straight, we're about to do the anthem. We're always about to do the anthem. Which verse do you want? That was a courtesy, you're getting all of them.",
  pride:
    "\"Heavy? It's *pride*, sugar. It's supposed to weigh something.\" She doesn't look up from the needle.",
  weigh:
    "A flag weighs eleven pounds dry, and thirty wet. I've weighed every one I ever made, and I can count the steps going under as well as anybody. Every time that man hollered for another flag I thought, it's sinking us, and somebody's bound to say something. And it was going to have to be me. So I sewed the fucking thing and sang over the top of it.",
  sail: "The oldest one we've got, the big one, isn't a flag. It's a sail. It's got the ropes for reefing it, and I've been sewing little porches over them since I was a girl. It'd cover that hole. I think it's the sail we came here on. I suppose somebody got here and was so pleased that they saluted it.",
  rhyme: "So verse forty-one's about you. What rhymes with captain? No, don't help me.",
  six: "Then there's no verse forty-one, and I don't have to rhyme anybody. Do you know, I haven't liked that song since verse six.",
  mustard:
    "Before you say one word to me: on your barbecue, is it vinegar or is it mustard? Careful. I've had brothers leave this porch over it.",
  wrong: "*Wrong*. Get out. Here, take a plate.",
  tongue:
    "I can't taste the sauce. I haven't tasted a thing since I burned my tongue in the big cook-off. I ask the dog. Twenty-two years I've been telling folks they're wrong about sauce, and I've been going by the dog's fucking *face*.",
  kelp: "There was one sauce I got a flicker off. Somebody brought me a jar of it from The Bleeding Edge. It's made of kelp. The dog left the country. And I stood there behind the pit and I *cried*, because I could taste something. It was horrible. I had two bowls.",
  lastJar:
    "You were there when the rest of it sank? There isn't any more? None? Then that's the last jar on the disc, on that shelf, behind the mustard. Don't tell the others it's there. I don't know who I'd be.",
  kitchens:
    "It's a woman called Loosi who makes it. Would you write to her? Don't say it's from me. Say you know a man with a dog.",
  wool: "But you asked what I know. I know wool and drippings. Look at this apron. I've boiled it, I've beat it, I've had it out in a storm, and there's so much fat rubbed in that water's never once got through it. I thought that was a thing wrong with me.",
  band: "A band strikes up as you land. It has been waiting. It plays the anthem, all forty verses, and you may walk about during them.",
  nine: "Verse nine. There is no better anthem / Than the one you're hearing now, / And if you know a better one / You're wrong, and this is how:",
  thirtyOne:
    "Verse thirty-one, about the oldest flag. 'Twas woven by the fireflies / From starlight and from dew, / And never was a bedsheet, / Or a thing the wind blew through.",
  one: "We came here in a boat, I think. / It's nice when it's not raining. / Hm hm hm hm, hm hm hm hm, / I don't know the next bit.",
  passing: 'Two citizens pass on the steps.\n"Mr. President."\n"Mr. President."',
  sign: "There is a sign by the flag: THERE IS NOTHING UNDER THIS FLAG. DO NOT LOOK. DO NOT LEAN.",
  enemy: "Her. Over there. In the cardigan. She's always after our sugar.",
  take: 'Dwight takes your drink with both hands. "I got you," he says. "Go on. I got you."',
  holeTwo:
    "It is a very good second hole. The water comes in through it at once. There is a standing ovation, somebody cries, and a flag is on its way.",
  log: "Drilled a second hole, to let the water out. It was very well received.",
  first: "There you are! You went off and left me holding your drink. I didn't drink any.",
  second:
    "I've still got your drink. I had a *bit*. It was getting warm. I topped it up. I don't know with what.",
  later:
    'Dwight is on the quay. "I got you," he says, and holds up your drink, and the crowd goes round him.',
  return:
    '"Oh. Right. Well, there you go." Dwight gives you the drink and looks at his hands. "I don\'t know what I do now." He says it quite cheerfully.',

  description:
    "The sea here is a patchwork quilt in blue calico. It is always dusk, and there are fireflies. Your ship leaves a line of white stitches behind her. Every solution that didn't work is another patch.",
  porchFlag:
    "You seen our flag? It's a picture of Ours, with a flag on it. And that flag's got a picture of Ours on it. I got four flags in, and I had to go and lie down.",
  loud: "Loud, probably",
  right: "Right, probably",
  skeptic: "Skeptic",
  sit: "Sit down",
  oil: "Oil it",
  fixes: ["Sand it down", "Build her a new one"],
  clues:
    "Purl's rocking chair squeaks, horribly, once each way. Eleven oil cans stand in a row along her rail, left by eleven visitors. They are all full but for a drop. There is a jar of salt by the chair. Whenever the chair squeaks, she smiles.",
  again: "There is a twelfth oil can on the rail. Purl rocks. The chair squeaks.",
  still: "You sit with her. The sun never goes down here, and the two of you watch it not go down.",
  bought:
    "Purl takes the money, counts it, and asks for one thing in writing: nobody is to touch the chair. Her ledger comes with the island. In it is every solution anybody ever had for the hole in Ours.",
  force:
    "There is nobody there to fight. Your crew breaks Purl's rocking chair getting off the boat. She stands there with a splinter in a bandaged hand. Her ledger comes with the island. It has one new row: [character name] · Theirs · Took it.",
  grudge: "I'd offer you a seat.",
  board: "Give her a squeaky board off your deck. Your ship will be a little slower.",
  amends:
    'Purl mends the chair with your board, rocks on it twice, and listens. "That\'s not Emmett," she says. "He had this chair forty years. It\'s near, though. It\'s in the next room."',
  book: "Read Purl's ledger",
  heading:
    "Thirty-one years of fixing the hole in Ours · Harlan Boon, 112 rows · Who · What · What happened",
  took: "Took it",
  captain: "Captain",
  fixed: "Quiet until Tuesday",
  failed: "Another step under water",
  cheer: "Everybody cheers. The hole gets bigger.",
  wet: "Wet shoes.",
  stepCount: (n: number) => `Front steps above water · ${n} of 9`,
  agree: "Agree",
  disagree: "It won't work",
  last: "Ask how the last one went",
  fine: "It went fine. They don't say any more about it.",
  delighted: "They're delighted that you agree. They try it at once, and it makes things worse.",
  flag: "They say it all again, louder, and put up another flag. The porch sits a bit lower.",
  heavy: "Flags are heavy",
  vinegar: "Vinegar",
  mustardAnswer: "Mustard",
  askEnemy: "Who's the enemy?",
  stepsLabel: "Front steps",
  seatLabel: "Seat of Government",
  roomLabel: "Flag room",
  pitLabel: "The pit",
  meeting: "All 212 Presidents are on the porch, rocking. Harlan has solution number 113 ready.",
  read: "Read Harlan his page",
  laugh:
    "You read Harlan his own page of Purl's ledger, out loud, in front of everybody. It takes some time. People laugh at first, and then they don't.",
  question: "You've always got the solution. How often was it the best one?",
  chairs: "The other two hundred and eleven Presidents turn their chairs round to look at you.",
  ask: "All right. What would *you* do?",
  unknown: "I don't know.",
  water:
    "Every rocking chair stops. It is quiet enough to hear the water under the floor. Nobody on Ours has ever heard it before. Then somebody speaks, and it's Harlan.",
  onions:
    "Bernard went ashore for onions and came back with nine recipes for them. He was told that each one is the only one.",
  bernard: spoken(
    "Bernard",
    "I've never heard you say 'I don't know' before. I thought you were poorly.",
  ),
  askH: "Ask Harlan",
  askP: "Ask Purl",
  askT: "Ask Tiny",
  askO: "Ask Odalee",
  piano: "Purl has a very good piano. It came out by the post as well.",
  rope: "Take the rope",
  ropeHint:
    "The old sail goes under the porch, well greased, and the sea will press it into the hole. Sail slowly half a turn turnwise round Ours, and keep close to the porch. The water runs towards Theirs.",
  watch:
    "You take the rope, with the old sail on the end of it. Everybody else lies on their stomachs and watches through the boards.",
  snag: "The old sail has snagged under the porch. Go back to Ours and take the rope again.",
  lift: "The old sail slides along under the porch, and stops, and the sea pushes it up into the hole like a hand. Carved on the underside of the porch: FREE FRUNKLE.",
  nineSteps:
    "The hole is stopped. The steps come back up, one at a time, all nine, with weed on them. Nobody cheers. They don't know who to cheer for.",
  whose: "Whose idea was it?",
  looks:
    "Odalee has to put a name in verse forty-one, so she asks you. Harlan is looking at your face.",
  mineLabel: "Mine.",
  nobodyLabel: "Nobody's.",
  invitation: "The Presidents are meeting on Ours, about the hole they haven't got.",
  back: "My Emmett used to say there's folks who fix a thing and folks who go back Thursday and see if it's still fixed. Who was the last one you helped, before you came here? [Contact], on [island]. You saw to that, I heard. Did you ever go back and look?",
  never: "You've a good many islands. Did you ever fix one? Not buy it. *Fix* it.",
  mm: "Mm-hm.",
  yes: "Yes.",
  no: "No.",
  letter:
    "Is it true that they've got a song with forty verses out there? The one we sing at home has only got one, and George starts too high.",
  post: ["Tell her straight", "Leave something out", "It was nice."],
  visitors:
    "Eleven Presidents came to see where you're from, all at once. I didn't know that you could have eleven. They've put up some bunting with your face on it. It's very cheerful.",
  soup: "A Mr. Boon came by, and said that he knew you. He asked me how I make soup, and then he *listened*. It took all afternoon. Nobody's ever wanted to know about the carrots.",
  drink: "HOLD MY DRINK",
  accept: "Take the drink",
  keep: "Leave it with Dwight",
  news: "The captain always says",
  rumour:
    'Somebody on the quay is hitting a pump with a hammer. "The captain always says, hit it." You have never said that.',
  stranger:
    "A stranger stops you on the quay. \"You're the one who said you didn't know. Can I ask you something? How do you tell when a thing's fixed?\"",
  doubt: "Never in Doubt",
  correct: "I Stand Corrected",
  declare: "Declare it solved",
  believed: "Well, if you say it's solved, that settles it. Thank you.",
  returned:
    "I'm sorry. You said that our problem was solved, and it's come back worse. We can't send you anything till it's fixed.",
  doesDoubt:
    "Once in each sea, say that an island's problem is solved, and the island's yours. The problem comes back worse, and stops trade until you settle it.",
  doesCorrect:
    "Once in each sea, take back an answer you gave somebody and give another. They remember both.",
  change: (was: string, next: string) => `Take back “${was}” · ${next}`,
  remember: (was: string, next: string) =>
    `You told me “${was}” before, and now it's “${next}”. I'm glad you came back to say so.`,
  patch: "Odalee's patch",
  about:
    "A quilted wool mat, rubbed with Tiny's drippings. It fits any hull, and slows a leak once.",
  fitted: "Odalee's patch is aboard. It will slow the next leak.",
  using: "Odalee's patch is slowing the leak.",
  boat: "Citizens of Ours are rowing out with tools, to fix your ship. There's nothing wrong with her. Keep moving.",
  meant: "She's meant to do that",
  fixedShip:
    "They've fixed the rudder. It worked before, and now it won't turn. The crew are putting it back.",
  permission: "Would you like us to fix that?",
  cannon:
    "There's a cannon salute coming. Get clear. Nobody here has ever taken the ball out first.",
  empty:
    "The cannon is going to fire you a salute. This time they check it first, and take the ball out.",
  hit: "The salute hits the ship. It was meant as a compliment.",
  furniture: "There's a dresser just under the water, from an earlier solution. Steer round it.",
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
