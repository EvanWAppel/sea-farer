export const SEA = "The Asylum";
export const HOST = "Observation";
export const wards = [
  {
    island: "Observation",
    former: "Nearer Pudding",
    opening: "A white building that is all windows, and every one of them faces another island",
    portrait: "contacts/asylum/lull.jpg",
    description:
      "Matron Superior Lull smiles in a quilted white coat outside a building full of windows.",
    name: "Matron Superior Lull",
  },
  {
    island: "Arm's Length",
    former: "Old Turnip",
    opening: "KEEP BACK signs all the way down the beach, and a wonderful smell of cooking",
    portrait: "contacts/asylum/tobiah.jpg",
    description: "Tobiah calls from a dinner table on the beach. Signs stretch into the fog.",
    name: "Tobiah",
  },
  {
    island: "Good Behaviour",
    former: "Nearer Doubt",
    opening: "A prison with the front door open",
    portrait: "contacts/asylum/ambrose.jpg",
    description: "Ambrose Latch has a spoon in his pocket. The prison gates stand open.",
    name: "Ambrose Latch",
  },
  {
    island: "Tuesday",
    former: "Upper Pudding",
    opening: "A ward with one calendar, which has one page",
    portrait: "contacts/asylum/winifred.jpg",
    description: "Winifred sits by a bowl of porridge under a one-page calendar.",
    name: "Winifred",
  },
  {
    island: "Nothing Wrong",
    former: "Nearer Elbow",
    opening: "Forty specialists round one bed",
    portrait: "contacts/asylum/bright.jpg",
    description: "Mr. Bright looks up from bed at forty solemn specialists.",
    name: "Mr. Bright",
  },
  {
    island: "Up",
    former: "Widow's Turnip",
    opening: "A lawn with a great many strings tied to it",
    portrait: "contacts/asylum/linnet.jpg",
    description: "Linnet floats above the lawn. Eleven Attendants hold her yellow ribbon.",
    name: "Linnet",
  },
  {
    island: "Phantom",
    former: "Former Turnip",
    opening: "A dry dock with nothing in it, and a nurse sweeping round the nothing",
    portrait: "contacts/asylum/tarrow.jpg",
    description: "Captain Tarrow watches over an empty dry dock where a nurse sweeps.",
    name: "Captain Tarrow",
  },
  {
    island: "Plus One",
    former: "Clerk's Receipt",
    opening: "A table laid for two",
    portrait: "contacts/asylum/gus.jpg",
    description: "An empty chair faces a table with two cups of tea and a pack of cards.",
    name: "Gus",
  },
  {
    island: "Welcome",
    former: "Great Turnip",
    opening: "A guesthouse, and a doormat that faces the wrong way",
    portrait: "contacts/asylum/amble.jpg",
    description: "Brother Amble listens outside the guesthouse with a notebook and pencil.",
    name: "Brother Amble",
  },
] as const;
export const inside = {
  name: "shit",
  portrait: "contacts/asylum/shit.jpg",
  description: "A vine offers shit a spoonful of peas beside a television full of static.",
} as const;
export const voices = {
  "Matron Superior Lull": {
    greeting:
      "And how are we this morning? Are we *cross?* We're allowed to be cross. We're going to be cross lying down.",
    open: "I made somebody a cup of tea. They said thank you, and they drank it, and then they put on their hat and went *home*. I had never seen that part. I stood at the window until they were quite small.",
    keys: "We have noticed that we kept the keys. We used to keep them on that same hook. We're not worried. We have only made a small note, and we have put your name at the top of it.",
    dead: "It has gone quiet. We thought that we should like that. We don't like quiet. We have been humming, so that there is something to write down. Today we wrote down 'hmm'.",
  },
  Tobiah: {
    greeting:
      "YOU'LL HAVE TO COME CLOSER! Oh. You *did*. Bloody hell. Nobody's ever... sit down, sit *down*, do you like lamb?",
    open: "Ninety for dinner. Strangers, every one. They come right up the beach and they shake my hand, they don't even look at it first. One of them's a right arsehole. I gave him seconds.",
    keys: "There's always a place laid for you. I lay one for your prisoners and all. I know what it is, looking at a boat and thinking, is that for me? So I don't ask, I just send it over. It's lamb.",
    dead: "I used to take her a plate on Sundays. Left it on the step, and she'd shout through the door that it was dry. It *was* dry. I'll still make it. I don't know who it's fucking *for*, now.",
  },
  "Ambrose Latch": {
    greeting:
      "Mind your pockets. Not because of me. I just think that people should mind their pockets.",
    open: "The doors are all open. I don't know what to *do* with myself. I broke into a place last night, through a window, with the door stood open beside me, and they gave me soup. They asked if I'd be back.",
    keys: "You've kept the locks, then. Good locks. Nine is sticky, and four's a bloody insult. I've left you a note on which ones you can open with a spoon. I've left *them* one as well. Force of fucking habit.",
    dead: "I've known murderers. I shared with one for six years. Nice lad, he did a lovely crossword. He said you think it'll be like putting something down. None of them ever said it helped.",
  },
  Winifred: {
    greeting: "Morning. It's Tuesday. Don't pull that face, I didn't fucking choose it.",
    open: "It's *Saturday*. I'd forgotten about Saturdays. Nobody's doing a thing! People just lie there! In the *grass!* I said to one of them, what are you waiting for? And he said, nothing. *Nothing!*",
    keys: "What day is it in your cells? You want to tell them. Scratch it on a plate if you have to. I had two years of the same porridge. It makes all the difference, does knowing it's Thursday.",
    dead: "What day did you do it? Well, that's her day now. It'll come round, and it'll be that again, and it'll never be the one after. I ought to fucking know.",
  },
  "Mr. Bright": {
    greeting:
      "Come in, come in, there's a queue. That gentleman is here about my knees. They're *extraordinary*. They're just knees.",
    open: "I have a cough, a limp and a bad tooth! A dog bit me! It didn't look at my chart, it simply *bit* me! I've been *out!* It's filthy out there! It's fucking *marvellous!*",
    keys: "I look in on your captains. I tell them never to say that they feel fine. Say that your knee aches. Give them a knee. I said that I felt fine, once, to a man with a pencil. Twenty-six *years*.",
    dead: "I always thought that she was the only one of us who was really ill. They had forty men round my bed looking for something, and she was across the water the whole time. I don't think that they had a word for it.",
  },
  Linnet: {
    greeting:
      "Up here! Up! You've got a bald patch! Nobody's told you, have they? Well, I'm fucking telling you!",
    open: "I can see all the way in, and all the way out. There's boats *coming*. They used to get so far, and see the white, and turn round. And now they're coming on *purpose!*",
    keys: "I can see into your cells from here. There's one who does press-ups, and one who just sits. He's waving, the sitting one. I waved back. I can't help it, I'm *friendly*.",
    dead: "I saw the light go off. I've been looking down on that light for years. It was horrible, it was blue, it never kept still, and I used to steer by it to get to sleep. I keep looking at where it fucking *was*.",
  },
  "Captain Tarrow": {
    greeting: "You're standing on my foredeck. I know there's no foredeck. Get *off* it.",
    open: "There's strangers sleeping in my dock. Families. With *blankets*. I've told them to mind the rigging. And they *do*, bless them. Every one of them, going past the mainmast. They duck.",
    keys: "I've a cabin in this dock that isn't there. It's below the waterline, and there's no handle. Put one of yours in it. I had three years of looking for the door of something that's gone. He'll never get out of that fucker.",
    dead: "You'd think it'd stop, wouldn't you, when the thing's gone. You'd think there'd just be a space. It doesn't. You'll be stood somewhere nice, with a drink. You'll feel it when it rains.",
  },
  Gus: {
    greeting: '(The chair is empty.)\n"Sit down. Not *there*. Jesus. That\'s Colin."',
    open: "I've got four people who can see me. *Four*. One of them's a kid. She looked right at me and said, 'Why's he got no shoes on?' I've not had shoes for nine years, and nobody fucking *said*. She's given me a *horse*.",
    keys: "You've got a fella in Cell Nine making somebody up. He's started leaving him half his bread. I'm not jealous. I know how it goes, that's all. They let you out, and then where's *he?* What's he like, this new one? Is he fucking *taller?*",
    dead: "I had a look for her afterwards. Where I go. She's not there. So somebody must have thought that she was *real*.",
  },
  shit: {
    greeting:
      "You're late, you've let the cold in, and that's my good floor. WHAT? You'll have to speak up. I've got the fucking *television* on.",
    open: "They've made the place next door into a *hotel*. For *anybody*. They walk in off the boat with their wet feet, and there's towels, and nobody writes it down. I said, who's going to pay for the air?",
    keys: "There's a chair come. Two men carried it in and they wouldn't take it away again. I never ordered a chair. And there's a television in front of it, and it's not even *on*. It's not for you to sit on. It's just got your fucking *name* on it.",
    dead: "(There is a chair with nobody in it, and a spoon on the floor.)",
  },
  "Brother Amble": {
    greeting:
      "Hush, please. It is speaking. 'Khhhhhhhhhh.' Oh, that's lovely. That's going in twice.",
    open: "Visitors may now come in and listen. I have put out a cushion. Most of them leave. One of them put his head on one side, and said that it was *on the wrong channel*. I am praying for him.",
    keys: "There is a second one, and it is silent. I sit with it in the afternoons. I have given it a volume of its own, and I have ruled the lines. I don't care for the last page. I haven't written it yet.",
    dead: "'Nothing.' 'Nothing.' 'Nothing.' I am still taking it down. I think that it may be the best thing it has ever said.",
  },
} as const;
export const rules = [
  "WELCOME! Stay as long as you need! What's mine is yours!",
  "Just a thought! If you're passing the sink!",
  "Fridays: floors. Saturdays: also floors.",
  "I have worked out what you cost. It is on the back.",
  "Air, 1 month.",
  "GARDEN. I tell everybody about that garden. Somebody ought to weed it.",
  "Since you are handy: roof, gutters, stairs, my mother.",
  "You said as long as I needed.",
  "OUT.",
] as const;
export const teen = {
  house:
    "You've been to the *house*. Is the list still up? On the kitchen wall, by the good tea towel I wasn't allowed? Did you see 'air'? I thought she was joking. I *laughed*. She charged me for fucking *air*.",
  television:
    "I fixed her that. Two days on my back with a lamp in my teeth, and she stood over me and said I was using the wrong elbow. It was working lovely when I left. That's not me. I wish it was. If I'd thought of it I'd have put it in a *frame*.",
  garden:
    "She told everybody about that garden. She'd have people stood at the window, saying 'ooh'. I never saw her touch it once. And now it does her *dinner?* With a spoon? Every night? Oh, that's good. Say it again, slower.",
  name: "It was... No. It's gone. She wrote it on every fucking spoon in the house, and it's *gone*. What do they call her? ...Ha!",
  stays:
    "Still at it, is she? Full volume? Good. I lay there last night and I thought about it, the noise, and the spoon coming. I thought that'd feel better. I thought I'd *sleep*. She's still *in* there, isn't she? Having her fucking dinner.",
  letter:
    "So she's dead. Good. I read that twice, and I had a biscuit. And then I read it again, and it still said you. But *you?* I had a plan. I'd been saving up bits. I had a *drawing*. It had a winch.",
  thanks: "Did she say thank you? To *you?* What had *you* ever fucking done for her?",
  happy:
    "No. Don't be daft. I've not been happy since I was about nine, and that was a ferret. I'm *satisfied*. It's like happy, only you can put it down and get on with some work.",
} as const;
export const admit = {
  quay: "There are four people in white, with their arms out. One of them has a blanket. It is a nice blanket.",
  who: '"There we are. Who have we got here?"\n"I\'m a captain. I own forty islands."\n"Of *course* we do."',
  emperor:
    '"And how long have we been God Emperor?"\n"Since lunch."\nHe writes it down. He writes down "lunch".',
  deny: '"I\'m not a patient."\n"They all say that."',
  agree: '"All right, I *am* a patient."\n"Oh, *well* done."',
  silent: '"Withdrawn," he says, and he writes that down too.',
  gown: "It is very soft. You have been in it for an hour, and you have been offered cocoa twice. You are frightened by how much you don't mind.",
  clipboard: "Somebody has put it down on a windowsill. You pick it up.",
  doctor: "Good morning, Doctor.",
  crew: "We've come to break you... why've you got a *clipboard?* Why are they fucking *bowing?*",
} as const;
export const ask = {
  tobiah: '"WE\'RE FINE!"\n"WHAT?"\n"WE\'RE *FINE!*"\n"YOU\'VE GOT *WHAT?*"',
  ambrose:
    "I got four years for the burglary, and that's fair, I was *in* the chimney. But the hearing's on Observation. And to get there you've to go out of the gate, and that's escaping. So I set off in good time, and they bring me back and give me ten more for it. I've done that six times. I've had sixty for the *punctuality*. Couldn't somebody just hold it here? I'd sit wherever you like.",
  winifred:
    "They put me to bed at nine, and somebody comes round with a pen and copies out the chart, and then it's Tuesday. It's been mince since the spring before last. I did tell them. I said, have you tried *not fucking looking* till after midnight? They wrote that down, and in the morning they hadn't. You're a doctor. Stop up with me. I'll be no trouble. I just want to see it go past.",
  bright:
    "I came in to visit my aunt. I'd brought her some grapes. Somebody took my pulse, to be friendly. I heard him say 'My God'. And he fetched another one, and *he* said it. They've never found a thing, and they can't let me go until they've cured it. My aunt went home years ago. She writes. You couldn't give me something, could you? Nothing much. Something that comes *out*.",
  linnet:
    "I'm not ill, I'm just *up*. I laughed at something, and my heels came off the floor. It's lovely up. You can see who's losing their hair. It's only horrible because there's eleven of them *holding on*, and they're frightened, and it comes up the string. They think I'll go for ever. I only want to go as far as I go. Somebody's got to tell them to open their hands.",
  tarrow:
    "They took her off me and sank her, and said that I'd feel better. They let me watch. I had her twenty-two years. Well, I don't feel better. I feel *barnacles*. Port side, low down, by the third plank. I've scratched every bit of myself there is, and it isn't on me. I can't fucking *reach*. Have you got a brush? Has it got a long handle?",
  gus: "She got well. I'm happy for her. I *am*. We used to play every night, her and me, and she'd do a voice for the queen. And they gave her a blue one in a paper cup, and she walked straight through me with a sandwich. That's nine years. I've kept the hand I was holding. It's a good hand. You wouldn't... no. You've got a boat to see to. Just the one game.",
  amble:
    "Her review is rather overdue. By a good many years. It wants one signature, and it must be a visitor's, who has heard the patient out from beginning to end. We did have one. He had a kind face, and he lasted nearly four minutes. He went out by the window. I shall be just here. I find it best to breathe through the mouth.",
  inside:
    "I had somebody to stay once. Out of the *goodness of my heart*. A tinkerer. Stay as long as you need, I said, that's the sort of person I am, you can ask anybody. I gave her the *small* towel. I let her do my roof. And do you know what she had the fucking nerve to do? She *ate*.",
} as const;
export const solve = {
  closer:
    "I said, we're *fine*. All of us. It cleared up. Nineteen *years* ago, on a Sunday. I ran down here to tell them, and they all ran back. Have you any idea how long I've been shouting that? I've got ever such a good voice now. Nobody's ever heard me do it quiet.",
  dinner:
    "There is a chair for you. There has been a chair for you every night for nineteen years. Somebody has kept it dusted.",
  crew: '"I\'m moving in."\n"You can\'t move in."\n"I\'m a fucking *leper*, Captain."',
  hearing: "Ambrose Latch. Are you sorry?",
  sorry:
    "I'm a *terrible* burglar. I've been caught sixty-one times. I'm the sorriest bastard you'll ever meet.",
  discharged:
    "He shakes your hand. He walks out of the gate. He comes back, and gives you your watch.",
  wait: "The two of you are sitting in the dark with your shoes off. She has got hold of your sleeve.",
  midnight: "Nothing happens. It happens all over the sea.",
  wednesday:
    "Is that it? Is that *Wednesday?* I thought there'd be a bang. It looks just the... no. No, it doesn't. Look at it. There's a *moth*. We never had a moth. Look at the fucking *state* of it. It's gorgeous.",
  splinter: "Ow! Oh, *ow!* Gentlemen! I have a *complaint!*",
  applause: "They take turns. When it comes out there is applause. Two of them have to sit down.",
  string: "Eleven Attendants shut their eyes. She doesn't go anywhere. She just stops *pulling*.",
  mast: "Oh, that's better. Oh, they've let go. That's all it was. I was only ever going to go about as high as a mast. I could have told them, if they'd stopped shouting. Have you *got* a mast?",
  left: "Left a bit. Left. Down. No, *my* left. There. THERE. Oh, you beautiful, *beautiful* bastard, don't stop.",
  wreck:
    "You are forty feet down with a brush, scratching a ship. Somewhere above you a woman you can't see is thumping the ground with one foot.",
  aces: "He has five aces. You can't see them. You can see where they *would* be.",
  gus: "Best game I've had in years. You're shit at cards, no offence. Not *her*. You know what I mean.",
} as const;
export const house = {
  mat: "It says WELCOME, to anybody who is leaving.",
  noise: "KHHHHHHHHHHHHHHHHHHHHH.",
  stand:
    '"Don\'t just *stand* there." You look for somewhere to sit. There is a chair. She has put her feet on it.',
  name: '"My name is                ." It is quite a nice name. You have no idea what it was.',
  vine: "A vine comes in over the sill. It is holding a spoon. It is very patient, and it has all day.",
  mouth:
    "I grew that! That's out of my own *garden!* Everybody says what a... *hhhrk*... what a lovely garden!",
  chair: "You know that you could just offer me the chair.",
  why: "Why should I?",
  form: '"Has the patient offered the visitor anything?" There is a box for yes. It is as good as new.',
  signed: 'You put down the pen. Nobody is surprised. "Same again next year," says Brother Amble.',
  plug: "It is behind the curtain. It was always behind the curtain. It comes out very easily.",
  picture: "It goes down to one small white dot.",
  thanks:
    '"Thank you," she says. Nobody has ever heard her say it before. She isn\'t very good at it.',
  dot: "It goes.",
  afterwards:
    "You wait to feel something. You give it a fair while. The vine is still there, holding out the spoon.",
  crew: '"Is it done? Do you feel better?"\n"No."\n"No. You don\'t fucking look it."',
} as const;
export const way = {
  invite:
    "We've been collecting *islands*, haven't we? One, and then another one, and we can't stop. And do they make us happy? No. It's all right. There's a bed made up, by the window. It has been made up since the day we came.",
  later: "Of course. In our own time. We'll just be *here*.",
  patients:
    "They bring their blankets. They bring Gus. Somebody has saved him a seat, and somebody else is sitting in it, and there is a row.",
  fleet:
    "It makes no noise at all. Forty white ships come up over the horizon like a headache going away.",
  hit: "It is blankets. It's only blankets. It is *so many blankets*.",
  shout: "Nobody is in trouble!",
  sleep: "Don't... don't shut your *eyes*, you fucking... oh, it's *warm*...",
  lost: "You wake up in a dressing gown. There is cocoa. There is a clipboard on the windowsill. Nobody ever learns.",
  clear:
    "Behind you there are eight islands, all the colours that there are. Somebody starts to sing. She doesn't know the words, and neither does anybody else.",
  one: "'Symptoms. One: hears voices from a box.'",
  who: "Yes. Poor thing. Who is it?",
  two: "'Two: writes them down.'",
  pen: '(She has stopped smiling. It takes a while, because it has been there a long time.) "...Go on."',
  three: "'Three: believes that everybody else is ill.'",
  shelf:
    "She takes down a volume of the minutes. She takes down another. There are forty of them, all in beautiful handwriting.",
  ill: "Oh dear. How long have *we* been like this?",
  bed: 'One by one they put down their pens, take off their shoes and get into the beds. "These are *dreadful*," says somebody in the dark. "Why did nobody *say?*"',
  rest: '"What do we do now?"\n"You have a lie-down. And then you go home."\n"...Is that *all?*"',
  choice:
    "The building is empty, and so are the beds. There is a hook by the door with every key on it.",
  open: "You turn the doormat round.",
  keys: "You put the keys in your pocket. In the house at Welcome, somebody has delivered a chair.",
} as const;

export const pictures = {
  open: {
    path: "outcomes/asylum/open-house.jpg",
    description:
      "Lull holds an empty cup as one guest leaves for the boat and another steps in wrapped in a quilt.",
  },
  keys: {
    path: "outcomes/asylum/visiting-hours.jpg",
    description:
      "Beyond the brass keys, shit glares at a new armchair beside hers and a dark television.",
  },
  turned: {
    path: "outcomes/asylum/turned-chair.jpg",
    description:
      "Beyond the brass keys, a single empty chair faces the door with a folded card on its seat.",
  },
  // The captain choices have no reply page yet.
  locked: {
    path: "outcomes/asylum/captain-locked.jpg",
    description: "The captain scowls through the bars at the keys hanging from the lock.",
  },
  free: {
    path: "outcomes/asylum/captain-free.jpg",
    description: "The captain grins back over one shoulder and strides away from the keys.",
  },
} as const;

export const W = {
  attendant: "An Attendant",
  deny: "I'm not a patient.",
  agree: "All right, I *am* a patient.",
  silentAnswer: "Say nothing",
  doctor: "Doctor.",
  good: "It is the good dressing gown.",
  machine: "Did it say anything before you switched it off, Doctor?",
  sign: "I can see it. LOOSI IS A GREAT RIDE.",
  denial: "There is no sign, Doctor. I have written that down.",
  prescription: "A prescription on the empty bed. FRUNKLE. FREE. Three times daily, with food.",
  shoe: "A bill for storage. One shoe belonging to a tinkerer. Teen Wibble.",
  doesntFit: "It no longer fits.",
  stamp:
    "\"'Discharged.' Stamped and everything. Sixty-one times I've stood up in front of somebody and told them I was sorry, and it turns out all I needed was a fucking *stamp*.\" He gives you your watch.",
  stamped: "Use the stamped form",
  skeptic: "Nobody, probably.",
  hurt: "Gus looks hurt.",
  inside: "Go inside",
  welcome: "Welcome",
  unknown: "You don't know me. You've *met my landlady*.",
  teen: "Teen Wibble",
  ask: {
    house: "Ask about the house",
    television: "Ask about the television",
    garden: "Ask about the garden",
    name: "Ask her name",
    stays: "Tell her about the review",
    thanks: "Tell her about the plug",
    happy: "Ask whether she's happy",
  },
  pocket: "You put the keys in your pocket.",
  turned: (name: string | null) => `Her chair faces the door. The card says ${name ?? "Captain"}.`,
  silent: "The second television is off.",
  hiss: "There is a hiss from the quay.",
  wreck: "Captain Tarrow’s wreck",
  mark: "The wreck is marked on the chart.",
  scratch: "Scratch the wreck",
  fog: "Lavender fog",
  sleep: "The crew are asleep.",
  awake: "The crew are awake.",
  round: "The night round",
  tucked: "One hand tucked in until morning.",
  back: "Back on deck. Rested and slightly ashamed.",
  card: "A New Year card from Gus. It is blank.",
  collect: "Take them aboard",
  out: "Get everybody out",
  later: "Not yet",
  ship: "Bring a frigate or a leviathan.",
  waiting: (names: string[]) => `Still waiting · ${names.join(", ")}`,
  sail: "Sail clear.",
  run: "Sail clear. C to throw off blankets.",
  throw: "Throw off the blankets",
  fire: "Fire at the padded fleet",
  again: "Go back for the others.",
  retry: "Try again",
  read: "Read the handbook",
  return: "Take the handbook to Observation.",
  fleet: (n: number, b: number) => `Padded ships · ${n}. Blankets · ${b}.`,
  missing: "Nobody asked her. Nobody says anything for a bit.",
  pirrig: "Pirrig is here. He is shouting.",
  feed: "Open House. Supper and small repairs.",
  lock: (name: string) => `Lock up the captain of ${name}`,
  release: (name: string) => `Release the captain of ${name}`,
  leave: (name: string) => `Let the captain of ${name} go`,
  keys: "Visiting Hours",
};

export const attendants = {
  name: W.attendant,
  portrait: "contacts/asylum/attendants.jpg",
  description: "Four people in white welcome you with a blanket and a clipboard.",
};
export const empty = {
  name: W.welcome,
  portrait: "contacts/asylum/empty.jpg",
  description: "An empty striped armchair beside the dark television. A spoon lies on the floor.",
};
export const turned = {
  name: W.welcome,
  portrait: "contacts/asylum/turned.jpg",
  description: "The empty chair faces the door. A folded card sits on the seat.",
};
