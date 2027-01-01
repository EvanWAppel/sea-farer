export const SEA = "The Asylum";
export const HOST = "Observation";
export const wards = [
  {
    island: "Observation",
    former: "Nearer Pudding",
    opening:
      "A white building that's all windows, and every window looks out at one of the other islands.",
    portrait: "contacts/asylum/lull.jpg",
    description:
      "Matron Superior Lull smiles in a quilted white coat outside a building full of windows.",
    name: "Matron Superior Lull",
  },
  {
    island: "Arm's Length",
    former: "Old Turnip",
    opening:
      "There are KEEP BACK signs all the way down the beach, and a wonderful smell of cooking.",
    portrait: "contacts/asylum/tobiah.jpg",
    description: "Tobiah calls from a dinner table on the beach. Signs stretch into the fog.",
    name: "Tobiah",
  },
  {
    island: "Good Behaviour",
    former: "Nearer Doubt",
    opening: "It's a prison, with the front door standing open.",
    portrait: "contacts/asylum/ambrose.jpg",
    description: "Ambrose Latch has a spoon in his pocket. The prison gates stand open.",
    name: "Ambrose Latch",
  },
  {
    island: "Tuesday",
    former: "Upper Pudding",
    opening: "It's a hospital ward. There's a calendar on the wall, and it has only got one page.",
    portrait: "contacts/asylum/winifred.jpg",
    description: "Winifred sits by a bowl of porridge under a one-page calendar.",
    name: "Winifred",
  },
  {
    island: "Nothing Wrong",
    former: "Nearer Elbow",
    opening: "Forty specialists are standing round one bed.",
    portrait: "contacts/asylum/bright.jpg",
    description: "Mr. Bright looks up from bed at forty solemn specialists.",
    name: "Mr. Bright",
  },
  {
    island: "Up",
    former: "Widow's Turnip",
    opening: "It's a lawn with a great many strings tied to it. They all go up.",
    portrait: "contacts/asylum/linnet.jpg",
    description: "Linnet floats above the lawn. Eleven Attendants hold her yellow ribbon.",
    name: "Linnet",
  },
  {
    island: "Phantom",
    former: "Former Turnip",
    opening: "There's a dry dock with nothing in it. A nurse is sweeping round the nothing.",
    portrait: "contacts/asylum/tarrow.jpg",
    description: "Captain Tarrow watches over an empty dry dock where a nurse sweeps.",
    name: "Captain Tarrow",
  },
  {
    island: "Plus One",
    former: "Clerk's Receipt",
    opening: "There's a table laid for two, and nobody sitting at it.",
    portrait: "contacts/asylum/gus.jpg",
    description: "An empty chair faces a table with two cups of tea and a pack of cards.",
    name: "Gus",
  },
  {
    island: "Welcome",
    former: "Great Turnip",
    opening: "It's a guesthouse, with a doormat that says WELCOME.",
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
    open: "I made a visitor a cup of tea. They said thank you, and they drank it, and then they put on their hat and went *home*. I had never seen anybody do that part. I stood at the window until they were quite small.",
    keys: "I see that we kept the keys to the cells. I used to keep them on that same hook, and I only meant to have them for a little while. We're not worried. I have just made a small note, and put your name at the top of it.",
    dead: "The box on Welcome has gone quiet. We have listened to it for years, and we always thought that we should like some peace. We don't. We have been humming, so that there is something to write down. Today we wrote down 'hmm'.",
  },
  Tobiah: {
    greeting:
      "YOU CAN COME CLOSER, YOU KNOW! IT'S QUITE SAFE! NOBODY EVER FUCKING BELIEVES ME! DO YOU LIKE LAMB?",
    open: "I had ninety for dinner last night. Strangers, every one. They come right up the beach and shake my hand, and they don't even look at it first. One of them's a right arsehole. I gave him seconds.",
    keys: "There's always a place laid for you. I cook for your prisoners and all. I know what it's like, watching a boat and wondering if it's coming for you. So I don't ask if they want any, I just send it over. It's lamb.",
    dead: "I used to take shit a plate on Sundays. I'd leave it on the step, and she'd shout through the door that it was dry. It *was* dry. I still cook it. I don't know who it's fucking *for*, now.",
  },
  "Ambrose Latch": {
    greeting:
      "Mind your pockets. Not because of me. I just think that people should mind their pockets.",
    open: "The prison doors are all open now, and I don't know what to *do* with myself. Last night I broke into the hotel on Welcome. I went in through a window, with the front door standing open beside me, and they gave me soup. They asked if I'd be back.",
    keys: "You're using the cells, then. They're good locks, mostly. Nine sticks, and four's a bloody insult. I've left you a note of which ones you can open with a spoon. I've left your prisoners a copy. Force of fucking habit.",
    dead: "I heard that you killed her. I've known murderers. I shared a cell with one for six years. Nice lad, he did a lovely crossword. He said you think it'll be like putting down something heavy. I've asked a good few others since, and none of them ever said it helped.",
  },
  Winifred: {
    greeting: "Morning. It's Tuesday. Don't pull that face, I didn't fucking choose it.",
    open: "It's *Saturday*. I'd forgotten we had Saturdays. Nobody's doing a thing! They're all just lying there in the *grass!* I asked one of them what he was waiting for, and he said, nothing. *Nothing!*",
    keys: "Do your prisoners know what day it is? You want to tell them. Scratch it on a plate if you have to. I had the same Tuesday for the best part of two years, with the same porridge. It makes all the difference, does knowing it's Thursday.",
    dead: "What day was it, when you killed her? Well, that's her day now. It'll come round every week, and everybody else will go on to the next one, and she won't. I ought to fucking know.",
  },
  "Mr. Bright": {
    greeting:
      "Come in, come in, there's a queue. That gentleman is here about my knees. He says they're *extraordinary*. They're just knees.",
    open: "I've been *out!* I have a cough, a limp and a bad tooth! A dog bit me! It didn't ask to see my chart, it simply *bit* me! It's filthy out there! It's fucking *marvellous!*",
    keys: "I look in on the captains you've locked up. I tell them never to say that they feel fine. Say that your knee aches. Give them a knee to be getting on with. I told a man with a pencil that I felt fine, once, and he kept me in bed for twenty-six *years*.",
    dead: "I always thought that shit was the only one of us who was really ill. They had forty specialists round my bed, looking for something, and she was just across the water the whole time. I don't think that they had a word for it.",
  },
  Linnet: {
    greeting:
      "Up here! Up! You've got a bald patch! Nobody's told you, have they? Well, I'm fucking telling you!",
    open: "I can see all the way out of this sea from up here. There's boats *coming*. They used to get as far as the white bit, and turn round and run for it. Now they're coming here on *purpose!*",
    keys: "I can see into your cells from up here. There's one captain who does press-ups, and one who just sits. The sitting one waved at me. I waved back. I can't help it, I'm *friendly*.",
    dead: "I saw shit's television go off. I've been looking down on that light for years. It was horrible, it was blue, it never kept still, and I used to look for it every night before I went to sleep. I keep looking at where it fucking *was*.",
  },
  "Captain Tarrow": {
    greeting: "You're standing on my foredeck. I know there's no foredeck. Get *off* it.",
    open: "There's strangers sleeping in my dock. Whole families, with *blankets*. I've told them to mind my ship. I know that she's not there. But they *do* mind her, bless them. Every one of them, when they come to the mainmast. They duck.",
    keys: "My ship's got a cabin below the waterline with no handle on the inside. Put one of your captains in it. I know there's no ship. That's what makes it so good. I spent three years looking for the way out of something that isn't there. They'll never get out of that fucker.",
    dead: "So you've killed her. You'd think that you'd stop feeling a thing, once it's gone. You'd think there'd just be a space. There isn't. You'll be standing somewhere nice, with a drink, and you'll feel it. It's worse when it rains.",
  },
  Gus: {
    greeting:
      "(There's nobody here. One of the empty chairs clears its throat.)\n\"Pull up a seat. Not *that* one. Jesus. That's Colin.\"",
    open: "I've got four people who can see me now. *Four*. One of them's a kid. She looked right at me and said, 'Why's he got no shoes on?' I've been barefoot for nine years, and nobody fucking *said*. She's imagined me a *horse*.",
    keys: "There's a captain in Cell Nine who's started making somebody up. He leaves him half his bread. I'm not jealous. I know how it goes, that's all. One day you'll let the captain out, and then where's his *friend?* What's he like, anyway, this new one? Is he fucking *taller?*",
    dead: "I had a look for her after she died, in the place where I go when nobody's thinking about me. She's not there. So somebody must have thought that she was *real*.",
  },
  shit: {
    greeting:
      "You're late, you've let the cold in, and that's my good floor. WHAT? You'll have to speak up. I've got the fucking *television* on.",
    open: "They've turned the place next door into a *hotel*. For *anybody*. They walk in off the boat with their wet feet, and there's towels, and nobody writes down what they've had. I said, who's going to pay for the air?",
    keys: "Two men carried another chair in here, and put it next to mine, and they wouldn't take it away again. I never ordered a chair. They've put a television in front of it, and it's not even *on*. It's not for you to sit on. It's just got your fucking *name* on it.",
    dead: "(There's nobody in shit's chair. The television is dark, and there's a spoon on the floor.)",
  },
  "Brother Amble": {
    greeting:
      "Hush, please. The box is speaking. 'Khhhhhhhhhh.' Oh, that's lovely. I shall write that down twice.",
    open: "Visitors may now come in and listen to the box. I have put out a cushion. Most of them leave. One gentleman listened with his head on one side, and told me that it was *on the wrong channel*. I am praying for him.",
    keys: "There is a second box now, and it has never said a word. I sit with it in the afternoons, in case it starts. I have given it a volume of its own, and ruled all the lines. I don't care to think what goes on the last page.",
    dead: "'Nothing.' 'Nothing.' 'Nothing.' The box stopped when you pulled out the plug, and I am still taking it down. I think that it may be the best thing it has ever said.",
  },
} as const;
export const rules = [
  "There are notices all over the kitchen wall, in shit's own neat handwriting. They are for somebody who used to live here. The first day's says, \"WELCOME! Stay as long as you need! What's mine is yours!\"",
  "The first week's says, \"Just a thought! If you're passing the sink!\"",
  'The second week\'s says, "Fridays: floors. Saturdays: also floors."',
  'The third week\'s says, "I have worked out what you cost. It is on the back."',
  'You look on the back. "Air, 1 month."',
  'The fourth week\'s says, "GARDEN. I tell everybody about that garden. Somebody ought to weed it."',
  'The fifth week\'s says, "Since you are handy: roof, gutters, stairs, my mother."',
  'Under that, somebody else has written, "You said as long as I needed."',
  'The last one says, "OUT."',
] as const;
export const teen = {
  house:
    "You've been to her *house*. Is the list still up? On the kitchen wall, by the good tea towel I wasn't allowed to touch? Did you get as far as 'air'? I thought she was joking. I *laughed*. She charged me for fucking *air*.",
  television:
    "I fixed that television for her. Two days on my back with a lamp in my teeth, and she stood over me and said I was using the wrong elbow. It was working lovely when I left. So the static's not me. I wish it was. If I'd done that, I'd have put it in a *frame*.",
  garden:
    "She told everybody about that garden. She'd stand people at the window till they said 'ooh'. I never saw her touch it once. And now it climbs in and feeds her? Her own rotten *veg?* With a spoon? Every night? Oh, that's good. Say it again, slower.",
  name: "It was... No. It's gone. She had it engraved on every fucking spoon in the house, and it's *gone*. What do they call her now? ...Ha!",
  stays:
    "So she's still in that chair, with the static on full volume? Good. I lay there last night and thought about the noise, and the spoon coming. I thought that'd make me feel better. I thought I'd *sleep*. But she's still *in* there, isn't she? Having her fucking dinner.",
  letter:
    "So my old landlady's dead. Good. I read the news twice, and I had a biscuit. Then I read it again, and it still said that it was you who did it. *You?* I had a plan for her. I'd been saving up bits. I had a *drawing*. It had a winch.",
  thanks:
    "She said thank you? To *you?* I did her roof, her floors and her fucking *mother*, and I never got one. What had *you* ever done for her?",
  happy:
    "No. Don't be daft. I've not been happy since I was about nine, and that was a ferret. I'm *satisfied*. It's like happy, only you can put it down and get on with some work.",
} as const;
export const admit = {
  quay: "Four people in white are waiting for you on the quay, with their arms out. One of them has a blanket. It is a nice blanket.",
  who: '"There we are. Who have we got here?"\n"I\'m a captain. I\'ve come to conquer the disc."\n"Of *course* we have."',
  emperor:
    '"No, I\'ve *done* it. I\'m the God Emperor."\n"And how long have we been God Emperor?"\n"Since lunch."\nHe writes it down. He writes down "lunch".',
  deny: '"I\'m not a patient."\n"They all say that."',
  agree: '"All right, I *am* a patient."\n"Oh, *well* done."',
  silent: 'You say nothing. "Withdrawn," says the Attendant, and he writes that down too.',
  gown: "They have put you in a dressing gown. It is very soft. You have been in it for an hour, and you have been offered cocoa twice. You are frightened by how much you don't mind.",
  clipboard: "Somebody has left a clipboard on a windowsill. You pick it up.",
  doctor: 'Everybody in the corridor stops and bows to you. "Good morning, Doctor."',
  crew: "Your crew come in through the window to rescue you. \"We've come to break you... why've you got a *clipboard?* Why are they fucking *bowing?*\"",
} as const;
export const ask = {
  tobiah:
    'Tobiah is at the far end of the beach, a long way behind the signs. He\'s shouting.\n"WE\'RE FINE!"\n"WHAT?"\n"WE\'RE *FINE!*"\n"YOU\'VE GOT *WHAT?*"',
  ambrose:
    "I got four years for burglary, and that's fair, I was *in* the chimney. But my hearing's over on Observation. To get there I've got to go out of the gate, and going out of the gate is escaping. So I set off in good time, and they bring me back and give me ten years more. I've done that six times. That's sixty years for *punctuality*. Couldn't you hold it here, Doctor? I'd sit wherever you like. And you could have the island, it's only me that wants to leave it.",
  winifred:
    "They put me to bed at nine, and somebody comes round with a pen and copies out yesterday's chart, and then it's Tuesday again. It's been Tuesday since the spring before last. I did tell them. I said, have you tried stopping up till midnight and *fucking looking?* They wrote that down. You're a doctor. Stop up with me tonight, and you can have the island. I'll be no trouble. I just want to see Wednesday come in.",
  bright:
    "There's nothing wrong with me. I came to visit my aunt, who did the laundry here. Somebody took my pulse, to be friendly, and I heard him say 'My God'. So he fetched another one, and *he* said it. They've never found a thing, and they can't let me go until they've cured it. My aunt retired years ago. She writes. You couldn't give me something, could you, Doctor? Nothing much. Something that comes *out*. I'd see that you got the island.",
  linnet:
    "I'm not ill, I'm just *up*. I laughed at something, and my heels came off the floor. It's lovely up here. What's horrible is that there's eleven Attendants *holding on* to my string, and they're frightened, and I can feel it coming up. They think I'll go for ever. I only want to go as far as I go. Get them to open their hands, will you? You can have the island. I hardly touch it.",
  tarrow:
    "They took my ship off me and sank her, and said that I'd feel better. They let me watch. I'd had her twenty-two years. Well, I don't feel better. I feel *barnacles*. Port side, low down, by the third plank. It itches like a bastard, and I can't fucking *reach*. She's on the bottom, just off the island. Find her and give her a scratch, and Phantom's yours. Have you got a brush with a long handle?",
  gus: "The woman who imagined me got well. I'm happy for her. I *am*. We used to play cards every night, and she'd do a voice for the queen. Then they gave her a blue pill in a paper cup, and she walked straight through me with a sandwich. That's nine years ago. I've still got the hand I was holding. It's a good hand. You wouldn't... no. You've got a boat to see to. Just the one game? Let me win, and you can have the island.",
  amble:
    "The patient in there is called shit, and her review is a good many years overdue. I need a visitor to hear her out from beginning to end, and then to sign for her. The last one had a kind face, and he lasted nearly four minutes. He went out by the window. If you can manage it, the island is yours. I find it best to breathe through the mouth.",
  inside:
    "I had somebody to stay once. Out of the *goodness of my heart*. A tinkerer. Stay as long as you need, I said, that's the sort of person I am, you can ask anybody. I gave her the *small* towel. I let her do my roof. And do you know what she had the fucking nerve to do? She *ate*.",
} as const;
export const solve = {
  closer:
    "Bloody hell. You walked past the signs. Nobody's ever... sit down, sit *down*. I was saying, we're *fine*. It was leprosy, and it cleared up, nineteen *years* ago, on a Sunday. I ran down here to tell people, and they all ran back. I've been shouting it ever since. Nobody's ever heard me say it quiet. Have some *lamb*. Have the island.",
  dinner:
    "There is a chair for you at Tobiah's table. They have put out a spare one every night for nineteen years, in case anybody came. Somebody has kept it dusted.",
  crew: 'One of the crew puts down their fork after the third course.\n"I\'m moving in."\n"You can\'t move in."\n"I\'m a fucking *leper*, Captain."',
  hearing: 'You sit down, and look at your clipboard. "Ambrose Latch. Are you sorry?"',
  sorry:
    "\"I'm a *terrible* burglar. I've been caught sixty-one times. I'm the sorriest bastard you'll ever meet.\"",
  discharged:
    "You write 'Discharged'. He shakes your hand, and walks out of the gate, and nobody stops him. Then he comes back, and gives you your watch.",
  wait: "It is five to midnight. The two of you are sitting in the dark with your shoes off. Winifred has got hold of your sleeve.",
  midnight: "One minute to midnight. Nothing is happening. It is happening all over the sea.",
  wednesday:
    "Is that it? Is that *Wednesday?* I thought there'd be a bang. It looks just the... no. No, it doesn't. Look at it. There's a *moth*. We never had a moth on a Tuesday. Look at the fucking *state* of it. It's gorgeous. Go on, have your island. I'm going to sit here and watch the rest.",
  splinter: '"Ow! Oh, *ow!* Gentlemen! I have a *complaint!*"',
  applause:
    "There are forty specialists and one pair of tweezers, so they take turns. When the splinter comes out there is applause. Two of them have to sit down. Mr. Bright is cured.",
  string:
    "The eleven Attendants shut their eyes and let go of the string. Linnet doesn't go anywhere. She just stops *pulling*.",
  mast: "\"Oh, that's better. That's all it was. I was only ever going to go about as high as a mast. I could have told them, if they'd stopped shouting. Have you *got* a mast? I could sit on top, and tell you what's coming.\"",
  left: "You're right on top of her! Left a bit. Left. Down. No, *my* left. There. THERE. Oh, you beautiful, *beautiful* bastard, don't stop.",
  wreck:
    "You are forty feet down with a brush, scratching a sunken ship. Somewhere above you, on the shore, Captain Tarrow is thumping the ground with one foot.",
  aces: "Gus puts down his hand. He has five aces. You can't see them. You can see where they *would* be.",
  gus: "\"Best game I've had in years. You're shit at cards, no offence. Not *her*. You know what I mean. Take the island. And I'll send you a card at New Year.\"",
} as const;
export const house = {
  mat: "The doormat is the wrong way round. It says WELCOME to anybody who is leaving.",
  noise:
    "There is a television in the front room, at full volume, with nothing on it but static. KHHHHHHHHHHHHHHHHHHHHH.",
  stand:
    '"Don\'t just *stand* there," says shit. You look for somewhere to sit. There is a second chair. She has put her feet on it.',
  name: 'She tells you her name. "My name is                ." It is quite a nice name. By the end of the sentence you have forgotten it.',
  vine: "A vine comes in from the garden, over the windowsill. It is holding a spoonful of rotten peas. It is very patient, and it has all day.",
  mouth:
    "I grew that! That's out of my own *garden!* Everybody says what a... *hhhrk*... what a lovely garden!",
  chair:
    'You tell her what everybody tells her. "All this would stop, they say, if you just once offered somebody that chair."',
  why: "Why should I?",
  form: 'Brother Amble passes you the form. If you sign it, she stays here. There is only one question on it. "Has the patient offered the visitor anything?" There is a box for yes. Nobody has ever needed it.',
  signed: 'You sign. She stays. Nobody is surprised. "Same again next year," says Brother Amble.',
  plug: "You look behind the curtain, and there is a plug. In all these years nobody has ever looked for a plug. It comes out very easily.",
  picture: "The picture shrinks to one small white dot, and shit goes with it.",
  thanks:
    '"Thank you," she says. Nobody has ever heard her say it before. She isn\'t very good at it.',
  dot: "Then the dot goes out.",
  afterwards:
    "shit is dead. You wait to feel something. You give it a fair while. The vine is still there, holding out the spoon to an empty chair.",
  crew: 'The crew are waiting for you outside.\n"Is it done? Do you feel better?"\n"No."\n"No. You don\'t fucking look it."',
} as const;
export const way = {
  invite:
    "We've been collecting *islands*, haven't we? We have all eight wards, and we still can't stop. Do they make us happy? No. It's all right. There's a bed made up for us at Observation, by the window. We'll be staying, of course. Everybody stays. If anybody tried to leave, we should only have to fetch them back.",
  later: "Of course. In our own time. We'll just be *here*.",
  patients:
    "The patients come aboard, and they bring their blankets. They bring Gus. Somebody has saved him a seat, and somebody else is sitting in it, and there is a row.",
  fleet:
    "The Attendants' fleet makes no noise at all. Forty padded white ships come up over the horizon like a headache going away.",
  hit: "They have fired a broadside at us. It is blankets. It's only blankets. It is *so many blankets*.",
  shout: '"Nobody is in trouble!" shouts an Attendant, through a loudhailer.',
  sleep:
    "The crew are up to their necks in blankets. \"Don't... don't shut your *eyes*, you fucking... oh, it's *warm*...\"",
  lost: "You wake up in a dressing gown, with a cup of cocoa. The patients are still aboard, and the fleet is still out there. There is a clipboard on the windowsill. Nobody ever learns.",
  clear:
    "We're clear of the fleet. Behind us there are eight islands, in all the colours that there are. Somebody starts to sing. She doesn't know the words, and neither does anybody else.",
  one: "You read Matron Superior Lull her own handbook. \"'Symptoms of madness. One: hears voices from a box.'\"",
  who: '"Oh, yes, that\'s a very bad sign. Poor thing. Which patient is it?"',
  two: "\"'Two: writes them down.'\"",
  pen: '(Lull has stopped smiling. It takes a while, because the smile has been there for a long time.) "...Go on."',
  three: "\"'Three: believes that everybody else is ill.'\"",
  shelf:
    "Lull goes to the shelf where they keep the minutes. She takes down a volume, and then another. There are forty of them, all in beautiful handwriting, and all they say is 'Khhhhh'.",
  ill: '"Oh dear. How long have *we* been like this?"',
  bed: 'One by one the Attendants put down their pens, take off their shoes and get into the patients\' beds. "These are *dreadful*," says somebody in the dark. "Why did nobody *say?*"',
  rest: '"What do we do now?" says Lull, when she\'s been tucked in.\n"You have a lie-down. And then you go home."\n"...Is that *all?*"',
  choice:
    "The patients are free and the Attendants are asleep, so the hospital is yours. You could open the doors, and take in any stranger who needs a bed. Or there's the hook on the wall, with the key to every cell, and you can think of a few captains who belong in one.",
  open: "You prop open every door in the place, and turn the doormats round to face the people coming in. All of them but one.",
  keys: "You put the keys in your pocket. In the house on Welcome, somebody has delivered a second chair, and a television to go in front of it. It isn't on.",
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
  doctor: "Brother Amble sees your clipboard, and calls you Doctor.",
  good: "They have heard that you're religious, so you get the good dressing gown.",
  machine:
    '"We heard about the machine in The Afterglow, Doctor. Did it say anything, before you switched it off?"',
  sign: "\"There's a sign out there. It says LOOSI IS A GREAT RIDE. The staff can't see it. Well, they say that they can't.\"",
  denial: '"There is no sign, Doctor. You asked me about a sign, and I have written that down."',
  prescription:
    "There is a prescription on a hook at the end of an empty bed. It says: FRUNKLE. FREE. Three times daily, with food.",
  shoe: 'There is an old shoe on a hook by the door, with a bill for storage tied to it. "One shoe, belonging to a tinkerer." The name inside the shoe is Teen Wibble.',
  doesntFit: "(You give Teen her shoe back. It doesn't fit any more.)",
  stamp:
    "\"It says 'Discharged'. Stamped and everything! Sixty-one times I've stood up in front of somebody and told them I was sorry, and it turns out all I needed was a fucking *stamp*.\" He gives you your watch, and the island.",
  stamped: "Use the stamped form",
  skeptic: 'You look at the empty chair. "Who\'s there? Nobody, probably."',
  hurt: "Gus is hurt. You can't see it, but the chair turns round.",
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
  turned: (name: string | null) =>
    `shit's empty chair has been turned to face the door. There is a card on it, and it says ${name ?? "Captain"}.`,
  silent: "The second television is off.",
  hiss: "You can hear a faint hiss from the quay. The second television still isn't on.",
  wreck: "Captain Tarrow’s wreck",
  mark: "Captain Tarrow's wreck is marked on the chart.",
  scratch: "Scratch the wreck",
  fog: "Lavender fog",
  sleep: "The lavender fog has put the whole crew to sleep. We'll drift until we're out of it.",
  awake:
    "We're out of the lavender, and the crew are awake. They all say they were only resting their eyes.",
  round: "The night round",
  tucked:
    "The night round came past with a lamp, and took one of the crew away to be tucked in. They'll be back in the morning.",
  back: "Last night's missing hand is back on deck, rested and slightly ashamed.",
  card: "A New Year card has come from Gus. It's blank. You can tell that he took trouble over it.",
  collect: "Take them aboard",
  out: "Get everybody out",
  later: "Not yet",
  ship: "You hold all eight wards, and the patients are ready to leave. They won't all fit in this. Bring a frigate or a leviathan.",
  waiting: (names: string[]) => `Still waiting · ${names.join(", ")}`,
  sail: "Make for open water.",
  run: "Make for open water. Press C to throw off the blankets.",
  throw: "Throw off the blankets",
  fire: "Fire at the padded fleet",
  again: "That's half of them safely out. Go back for the others.",
  retry: "Try again",
  read: "Read the handbook",
  return:
    "There's been a handbook on your clipboard all this time, underneath the chart. It's the Attendants' own. Take it to Observation, and read it to them.",
  fleet: (n: number, b: number) => `Padded ships · ${n}. Blankets · ${b}.`,
  missing:
    "Everybody got out but shit. Nobody mentions it until we're well out at sea, and then nobody says anything for a bit.",
  pirrig:
    "Pirrig has come all the way from Abna to tell the Attendants how he escaped. He is shouting.",
  feed: "Open House. They gave us supper and did some small repairs, and they wouldn't take any money.",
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
