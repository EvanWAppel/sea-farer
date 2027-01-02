import {
  answerHere,
  available,
  nearLisa,
  passHere,
  quest,
  validHere,
} from "../../sim/seas/reasonable";
import { ARCADIA, CLARA } from "../arcadia";
import type { Answer, SeaClaims, Step } from "../claiming";
import type { Contact } from "../contacts";
import { GOODS, type Good } from "../goods";
export const BIRCH = "Birch Landing";
export const LIGNITE = "Lignite Mountain";
export const MONUMENT = "Monument Island";
export const OLD_MAN = "Island of the Old Man";

export const HOME_CONTACTS: readonly Contact[] = [
  {
    island: LIGNITE,
    former: "Nearer Umbrage",
    name: "Herschel",
    portrait: "contacts/herschel.jpg",
    description: "Herschel, a coal miner scowling through a layer of black dust",
    greeting:
      "Don't you dare light a match around here. The coal dust will go up, and we'll all be blown to hell. Now, what is it that you want here?",
    accepted: "Thank God, now somebody else is responsible for all of these lives.",
  },
  {
    island: BIRCH,
    former: "Damp Shin",
    name: "Beth",
    portrait: "contacts/beth.jpg",
    description: "Beth, a fair-haired logger with an axe over her shoulder at the timber quay",
    greeting:
      "Well, we've been doing just fine without you, so what are you bringing to us to try to convince us that you're worth anything?",
  },
  {
    island: MONUMENT,
    name: "The Docent",
    portrait: "contacts/docent.jpg",
    description: "The Docent in a brown habit, clutching the monument register",
    greeting:
      "I’ll need your name for the register. And the statue’s name, if you happen to know it.",
  },
  {
    island: "Lesser Arcadia",
    former: "New Biscuit",
    name: "Demeter",
    portrait: "contacts/demeter.jpg",
    description: "Demeter in a pinstriped suit, chin held high above his silk cravat",
    scene: "Demeter shows you the seaport, then the market. He asks how many of each Arcadia has.",
    greeting: "You know, we're better than you, right?",
  },
  {
    island: "Sabot",
    former: "Upper Regret",
    name: "George",
    portrait: "contacts/george.jpg",
    description: "George, a worried weaver holding a shuttle wound with red yarn",
    scene:
      "You can hear the looms from the ship. One by one they stop as George walks down to meet you.",
    greeting: "Have you heard about these machines that are going to steal our weaving jobs?",
  },
  {
    island: OLD_MAN,
    former: "Great Comfort",
    name: "Lewis",
    portrait: "contacts/lewis.jpg",
    description: "Lewis the sawyer glancing over his shoulder at the island’s only tree",
    scene:
      "There is one tree on the island. Every day Lewis saws it into planks, and every morning it’s back. He keeps his voice down near it.",
    greeting:
      "I wonder if the old man is ever going to have a problem with us chopping him down every day.",
  },
  {
    island: "Widow's Kettle",
    name: "Lisa",
    portrait: "contacts/lisa.jpg",
    description: "Lisa wearing armfuls of gold bangles and enough necklaces to cover her apron",
    scene:
      "The farmers here make gold jewellery between harvests. Lisa takes off six bracelets to shake your hand.",
    greeting:
      "This stuff looks so pretty, but it'll make you sink like a stone. We just can't seem to get rid of it fast enough.",
  },
];

export const SEA = "The Reasonable Sea";
export const EDEN = {
  afloat: 1,
  speed: 0.6,
  clear: 650,
  sulkDays: 3,
  sulk: 0.05,
  best: 0.15,
  fame: 0.05,
  giftDays: 5,
  gift: 5,
  inscription: "IN EVERLASTING MEMORY OF",
  graffiti: "FREE FRUNKLE",
  greeting: (name: string) => `Hello, ${name}!`,
  clean: (name: string) => `${name} · A clean patch`,
  torn: (name: string) => `${name} · A torn sleeve`,
  news: (sea: string, port: string, goods: Good[]) =>
    `There's a place called ${port}, out in ${sea}. They've got more ${goods.map((g) => GOODS[g].name.toLowerCase()).join(" and ")} than they know what to do with.`,
  tree: "The tree",
  gossip: "Gossip",
  offer: "Offer the necklace",
  mangle: "mangle",
  log: "Gordon",
  necklace: "gold necklace",
  present: (name: string, coin: number) =>
    `${name} sent you ${coin} coin, to say thank you for the name on the statue.`,
  names: {
    [LIGNITE]: "BIG CUTHBERT",
    [BIRCH]: "LONG ANDERS",
    "Lesser Arcadia": "CORNELIUS PENNYFATHER",
    Sabot: "NOT TELLING",
    "Widow's Kettle": "HER HUSBAND",
    [OLD_MAN]: "THE OLD MAN",
    [ARCADIA]: "BRIAN",
  } as Record<string, string>,
};
export const neighbours = {
  Herschel: {
    topics: {
      "The statue":
        "That's Big Cuthbert, the best miner there ever was. The mine bought a digging machine to replace him, so he raced it, with nothing but a shovel and a cheese sandwich. And the bastard won. Trouble is, he didn't stop. He dug clean through the bottom of the disc and fell out the other side. They only ever found the sandwich.",
      Machines:
        "I hear they're building a machine to dig coal. It won't get tired, it won't stop for dinner and it won't get the cough. Well, I'll tell you what else it won't do. It won't stand here and warn you about the explosion. It won't give a shit.",
    },
    greetings: {
      won: "BIG CUTHBERT, carved in stone. I've been saying it for years, and they all told me to go and have a lie-down. Well, I was right about him, so I'm right about the explosion. I'd start packing.",
      lost: "So you picked somebody else's man. Fine. But that's eighty feet of statue with the wrong name on it, and when it falls on somebody, don't come crying to me.",
      mine: "You put your own name on eighty feet of rock, on top of a mountain? When that comes down, everybody will know exactly who to blame. You're braver than I am. I don't even put my name on my lunch.",
      blank:
        "You left it blank? Good. Anything you carved up there would only get blown off in the explosion.",
    },
  },
  Beth: {
    topics: {
      "The statue":
        "That's Long Anders, the greatest logger who ever lived. He could eat ten thousand flapjacks at one sitting. He had an ox named Dude, made of solid blue steel, that could haul a whole forest home in one trip. And my gran said that in thirty years, neither of them ever washed a fucking dish.",
      Machines:
        "People say there's a machine coming that can cut down a tree in one bite. Fine. Can it look after four thousand logs, and know when one of them's gone? I'd give it a week before it cut down the fucking quay.",
    },
    greetings: {
      won: "LONG ANDERS. I took the whole yard up the mountain to see it. Nobody said a word. Then somebody got the flapjacks out, and I'm not going to tell you who cried.",
      lost: "You carved the wrong name. It's Long Anders, and I'm going to tell you so every time I see you. I sail past that statue on my days off now, just to be pissed off at it.",
      mine: "You carved your own name on it? You cheeky shit. It doesn't even look like you. He's stood still for hundreds of years, and you've never managed five minutes.",
      blank: "Blank's fine. Everybody knows it's Long Anders anyway.",
    },
  },
  Demeter: {
    topics: {
      "The statue":
        "That is Cornelius Pennyfather, the inventor, and a personal hero of mine. He built the first ship that could sail itself. No captain, no crew, no wages! Sadly, he forgot to give it a way to stop. It sailed straight off the edge of the world with Cornelius on deck, waving both arms. I like to think he was waving goodbye.",
      Machines:
        "I'm told that somebody is building a machine to replace people like me. I'd like to see it fucking try. It took my family four generations to learn to look down on people properly. My father could do it lying in bed.",
    },
    greetings: {
      won: "CORNELIUS PENNYFATHER. Naturally. I was never worried. I had the commemorative napkins printed in March. We're ringing the bells on all seven piers.",
      lost: "You chose somebody else? Over Cornelius? I shall write a letter to the newspaper, as soon as we have a newspaper. I shall sign it 'Disappointed of Lesser Arcadia', and you'll know exactly who it is.",
      mine: "You carved your own name on it. I've looked at that empty plinth for forty years, wondering whose name could possibly be good enough, and it never once occurred to me to use mine. I am fucking furious.",
      blank:
        "You left it blank. How very Arcadian. Still, I'd rather see no name up there than one of theirs.",
    },
  },
  George: {
    topics: {
      "The statue":
        "That's the little man who could spin straw into gold. He did the work of forty weavers in one night! He said he'd go away for good if anybody could guess his name, and nobody ever did. That's why there's no name on the plinth. So as far as I know he's still out there, and he's still faster than me.",
      Machines:
        "Somebody told me they're building a loom that works all by itself. No weaver! It'll start with the sleeves, because nobody likes doing sleeves, and we'll all say thank you very much. Then one morning I'll come down to work and it'll be sitting in my chair. I've started taking the chair home at night.",
    },
    greetings: {
      won: "NOT TELLING! That's exactly what he'd say! Two hundred years he's refused to tell anybody his name, and now it's carved on a mountain that he won't. Oh, he'd be fucking livid. Thank you.",
      lost: "That isn't his name. He never told anybody his name, and now you've gone and guessed wrong, in stone. I lie awake at night, and I swear I can hear him laughing at us.",
      mine: "So that was his name! And it's your name too! What are the odds? I've been guessing for years, and I wasn't even close.",
      blank:
        "You left it blank? Then he's won again. Nobody's ever guessed it, and now nobody ever will.",
    },
  },
  Lisa: {
    topics: {
      "The statue":
        "That's the Weeping Widow's husband. He told her he was popping out for a minute, and he never came back. She's been crying on our beach most nights since. I asked her what his name was, so that we could get it carved up there, and she cried even harder. I think she's forgotten it. I think that's what she's fucking crying about.",
      Machines:
        "A machine that makes jewellery? God, no. We can't get rid of what we've got. I made two bracelets before breakfast today, and I wasn't even trying, I was looking for a spoon. If somebody builds a thing that makes this shit any faster, the whole island will sink.",
    },
    greetings: {
      won: "HER HUSBAND. That's perfect. The Widow went up to read it, and she stood there a good hour with her hand on the letters. She still cried, but it was quieter. We all got some sleep.",
      lost: "You put somebody else's name on her husband, and nobody's told the Widow yet. I said that the statue's closed for cleaning. I said that it's a very big statue and a very slow cleaner.",
      mine: "The Widow went up to see if they'd carved her husband's name, and it was yours. Now she wants to know if you're married. I'd lock your cabin door at night, love.",
      blank:
        "Blank's probably best. I've listened to her calling for him at night, and it's a different name every time. Whatever you'd carved, she'd have cried.",
    },
  },
  Lewis: {
    topics: {
      "The statue":
        "That's him. That's the old man, back when he was still a man, before he turned into our tree. My father cut that tree down every day of his life, and his father did it before him, and now it's me. And nobody in my family ever once asked who he used to be. Keep your voice down. He'll know that we're talking about him.",
      Machines:
        "If a machine wants this job, it can fucking have it. It could cut him down every day and not feel a thing. It could go home and enjoy its dinner. Everybody else round here is scared that the machines are coming. I'm scared that they're not.",
    },
    greetings: {
      won: "THE OLD MAN. So now everybody knows who he was. I went up to pay my respects. I was standing there with my head bowed, and I looked down, and I'd brought the fucking saw.",
      lost: "So the statue's somebody else. Good. Then he never was a man. He's only a tree, and all I've ever done is cut down a tree. The same tree, every day, for twenty-two years. That's fine, then. That's just a job.",
      mine: "He asked me who you are. The tree did. I've known him for twenty-two years, and it's the first thing he's ever asked me. I panicked. I told him I'd never fucking met you.",
      blank:
        "I think the old man likes it blank. I told him about it this morning, and he creaked, but it was one of his nicer creaks.",
    },
  },
  Clara: {
    topics: {
      "The statue":
        "Oh! Isn't that Brian? I've never met Brian. Nobody has, he isn't here yet. But everybody says he's coming, and I've always thought that he'd have a face like that.",
      Machines:
        "I expect they'll build one that says hello to people. I'd like that. It could stand on the beach and say hello when I'm busy with the hens. And if nobody came that day, it could say it to me.",
    },
    greetings: {
      won: "BRIAN! Oh, I am pleased. I'm going to bake him a cake for when he comes. I don't know what kind he likes, so I'll make a plain one, and then he can't be disappointed.",
      lost: "Oh, well, that's nice for them. I did think it was Brian. But they've been waiting for years and years to see their name up there, and I only thought of mine on Tuesday.",
      mine: "It's got your name on it! You can see it from our beach, if you stand on the cart. I've been telling everybody that I know you. Will you stay for dinner? I've made too much.",
      blank:
        "You left room for it, then. That's thoughtful. If we ever do find out who he is, we can just pop it in.",
    },
  },
  "The Docent": {
    topics: {
      "The statue":
        "I am not permitted an opinion. I have dusted him every morning for nineteen years, starting with the left shoe. In that time everybody in this sea has told me who he is, and they have all been certain, and no two islands have agreed. I thank them, and I write it in the register.",
      Machines:
        "It has been suggested that a machine could guard the statue in my place. It would not need a coat, or an evening off. I wrote to ask whether it would mind being alone up here all night. I have not had a reply.",
    },
    greetings: {
      won: "",
      lost: "The plinth has a name on it now. For nineteen years, visitors asked me who he was, and I told them that nobody knew, and they stayed and talked about it. Now they read the name and go home. It is very quiet.",
      mine: "You have now signed your name here twice. The second time was on the statue. I am required to dust it, and I have had to ask for a ladder.",
      blank:
        "Everybody else who comes up here is certain who he is. You had the chisel, and you put it down. I have placed a chair for you next to mine. It faces him. We need not talk.",
    },
  },
};
export const lines = {
  "Clara, with the tablecloth":
    "Now, about you conquering us. I thought that we ought to do it properly, so I've brought a tablecloth to wave. It's the good one. It was my mother's. I've never surrendered before, so you'll have to tell me how it goes. Do I kneel, or do you, or do we take turns?",
  "Clara, afterwards":
    "There, that was nice. Arcadia's all yours. Now, there are seven more islands round here, and somebody on each of them has got some little thing that's bothering them. If you help, I should think they'd let you have the island. Or you could just buy it. People do like money. But it's not as friendly, is it?",
  "Herschel, with the apology":
    "You want the mountain? Then sign this. It's my apology for the explosion. I've written it in advance, because I won't be here afterwards. 'To whom it may concern. Sorry about the noise.' It took me thirty years to get that right. Now it needs a witness, and everybody I know is going to be dead.",
  "Herschel, once it is signed":
    "Thank God, now somebody else is responsible for all of these lives.",
  "Beth, on the log":
    "You can find my log. There should be four thousand and twelve in this yard, and there are four thousand and eleven. It's Gordon. Third row, leans to the left. I don't name all of them, I'm not mad. Herschel's roof has been falling in, so I'd look there first. Bring Gordon home and the island's yours.",
  "Herschel, about the log":
    "So that's Gordon. Well, Gordon's holding my roof up. Him and a bucket. I'm not saying he isn't Beth's. I'm saying that if you take him away, half of this mountain lands on my bed. Bring me something else to prop it up with, and you can have the bloody thing.",
  "Beth, when you bring it back": "Is that Gordon? Where the hell has he been? He's filthy.",
  "Beth, once she has it back":
    "He was holding up Herschel's roof? Poor bastard. Right. That's four thousand and twelve. You went all that way for one log, and you only laughed at me once. The island's yours. Look after it. And if you ever move a log, tell me first.",
  "The Docent, leaving":
    "I have not had an evening off in nineteen years, and there is a play tonight. Would you watch the statue until morning? In return, you may have the island. He does not do anything. If he does do anything, please tell me.",
  "The night at the statue":
    "Around midnight a woman in black comes up the mountain, crying. It's the Weeping Widow, from Widow's Kettle. She climbs onto the plinth and puts her arms around the statue. The lantern goes out. You can't see a thing after that, but you can hear plenty. She calls him by three different names.",
  "The Docent, in the morning": "Did anything happen?",
  "The Docent, told the truth":
    "I see. There is no column for that in the register. I shall have to start a second register. The island is yours. Thank you for the evening.",
  "The Docent, told no":
    "No. It never does. Thank you. The island is yours. The play was about a man who waits for something to happen. I found it very exciting.",
  "Demeter, on the piers":
    "Lesser Arcadia has seven piers. It says so in the brochure, it's painted on the plates, and I've said it at dinner in front of people. Now the harbourmaster wants a visitor to count them and sign for it. Would you? You may find that you get six. Everybody does, the first time.",
  "Demeter, if the count says seven":
    "Seven! In writing! Oh, you wonderful person. There are six, obviously. There have only ever been six. I said seven once at a dinner, and then it got into the brochure, and I haven't slept since. Take the island. I mean it. I'd have given you two.",
  "Demeter, if the count says six":
    "Six. Yes. Well, let's not be hasty. Nobody else needs to see that. It's only one pier! Nobody was ever hurt by a pier that wasn't there! What do you want? The island? Fine. Take the fucking island. Just cross that out and write seven.",
  "George, on the crate":
    "Well, one of them's here! It came on Tuesday, in that crate, with no note. I put my ear against it and I could hear ticking. That turned out to be me. Would you open it, and take whatever's in there a long way away? I'll be behind that wall. If it asks for me, I've moved.",
  "George, once it is open":
    "It's a mangle. It's for squeezing the water out of laundry. You have to turn the handle yourself, with your own arm. I've been sleeping in a boat for a week because of a fucking mangle. I said goodbye to my mother. Take it away. Take the island too. I need to lie down.",
  "Lewis, asking":
    "Twenty-two years I've been cutting that tree down. Every day I saw him into planks, and every morning he's back, good as new, and he's never said one word about it. I can't stand it. Would you go and tell him that we're sorry? I'd do it myself, but he knows my voice. Say it was my cousin.",
  "Lewis, if the island is already yours":
    "He's your tree now, so he's your problem too. Would you go and tell him that we're sorry? He knows my voice.",
  "The tree":
    "Huh? What do you mean, sorry? I thought I was being helpful. Do they want me to stop?",
  "The tree, told to stop":
    "Right you are. No more planks, then. I'll just be a tree. I've never seen an evening, I'm always in bits by then, and I'm told that they're nice. And you do hear things, standing about. Come back if you want the news. Did you hear about the king who's two-thirds god? He's only one sea over.",
  "Lewis, if it stops":
    "Thank god. Now I can do something with my life. Maybe have a family. Or get a real job!",
  "The tree, told to carry on":
    "Lovely. Same time tomorrow, then. And would you tell Lewis that he's getting ever so good at it? When he started, poor lad, he used to shut his eyes and miss.",
  "Lewis, if it carries on": "Oh that has got to be even worse!",
  "Lisa, giving the necklace":
    "Here, have a necklace. Stand still, it takes two of us to lift it. There! It suits you. It's solid gold, it'll slow your ship right down, and no, you can't give it back. What you can do is drop it in the sea, a long way from my beach. Do that, and you can have the island.",
  "The necklace, aboard":
    "The ship is dragging herself along under the weight of the gold necklace. You're a good way out from Widow's Kettle. Nobody would ever find it here.",
  "The necklace, too close":
    "You can still see Widow's Kettle from here. Anything you drop now could wash up on Lisa's beach.",
  "The necklace, washed up":
    "You dropped it too close to Widow's Kettle. By morning it will be back on Lisa's beach. Ask her for it, and throw it over further out.",
  "Anybody offered it":
    "Oh no. No, thank you. Somebody gave me one of those once. It went through the bed, and then it went through the floor. We all sleep in the kitchen now.",
  "Lisa, once it is gone":
    "We felt that land from here! It went straight down, did it? You beautiful bastard. That was my grandmother's, and her grandmother's, and there wasn't a straight neck in the family. The island's yours. Have a bracelet.",
  "The Docent, with the chisel":
    "You hold every island in this sea, so the question is now yours. Who is he? Tell me what to carve, and I will carve it. The island you agree with will be grateful. The others will sulk. You may also leave it blank. I have brought the good chisel. / So. Who is he?",
  "The Docent, once a name is carved":
    "It is done. I have swept up the chips. I expect that six islands will write to me.",
  "The Docent, once it is blank":
    "Very well. I shall put the chisel away. They will go on arguing about it, and I think that they would miss it if they stopped.",
  "The Docent, once it is your name":
    "That is your own name. I see. It is done. It is rather large. I expect that people in other seas will hear about this.",
  "The Docent, on Frunkle":
    "Somebody has already written FREE FRUNKLE underneath. I do not know who Frunkle is.",
};

const { mangle, log, necklace } = EDEN;
const apology = { says: "Say sorry", next: 1 };
const crate: Step = {
  text: lines["George, on the crate"],
  choices: [
    {
      says: "Open the crate and take it away",
      give: [mangle],
      after: lines["George, once it is open"],
    },
  ],
};
const toss = "Throw the necklace overboard";
const tree = { name: EDEN.tree, portrait: "", description: EDEN.tree };
const gold = { name: "The gold necklace", portrait: "", description: "The gold necklace" };
const lisa = HOME_CONTACTS.find((c) => c.name === "Lisa");
const localColour = {
  name: "Local Colour",
  does: "The island you agreed with gives you its best prices, or sends you a present now and then. The others sulk for a few days.",
};
const household = {
  name: "Household Name",
  does: "Strangers in other seas know your name, and charge you a little more.",
};
const nobody = {
  name: "Nobody in Particular",
  does: "Everybody still likes you. The Docent keeps a chair for you.",
};
const spoken = (said: string, perk: { name: string; does: string }) =>
  `${said} ${lines["The Docent, on Frunkle"]}\n${perk.name}. ${perk.does}`;
const carved = {
  path: "outcomes/reasonable-sea/carved.jpg",
  description: "The Docent looks up at the new name above a chisel and fresh chips of stone.",
};
const blank = {
  path: "outcomes/reasonable-sea/blank.jpg",
  description: "The Docent keeps an empty chair for you facing the blank plinth.",
};
const inscriptions = Object.entries(EDEN.names).map(([as, says]) => ({
  as,
  says: `${says} (${as === ARCADIA ? CLARA.name : HOME_CONTACTS.find((c) => c.island === as)?.name})`,
  after: spoken(lines["The Docent, once a name is carved"], localColour),
  picture: carved,
})) as [Answer, ...Answer[]];

export const reasonable: SeaClaims = {
  sea: SEA,
  colours: { plate: "#1d525e", words: "#fffaf0" },
  contacts: HOME_CONTACTS,
  all: true,
  peaceful: true,
  localTerms: true,
  home: ARCADIA,
  valid: validHere,
  onAnswer: answerHere,
  onTick: passHere,
  canOffer: available,
  quest,
  memories: neighbours,
  problems: [
    {
      island: ARCADIA,
      steps: [
        {
          text: lines["Clara, with the tablecloth"],
          choices: [{ says: "Accept the surrender", after: lines["Clara, afterwards"] }],
        },
      ],
    },
    {
      island: LIGNITE,
      mark: "dust",
      steps: [
        {
          text: lines["Herschel, with the apology"],
          choices: [{ says: "Sign the apology", after: lines["Herschel, once it is signed"] }],
        },
      ],
    },
    {
      island: BIRCH,
      steps: [
        {
          text: lines["Beth, on the log"],
          choices: [{ says: "Look for Gordon at Lignite Mountain", next: 1 }],
        },
        {
          where: { island: LIGNITE },
          text: lines["Herschel, about the log"],
          more: "Whatever is in George's crate at Sabot might do the job.",
          choices: [
            { says: "Prop up the roof and take Gordon", take: [mangle], give: [log], next: 2 },
          ],
        },
        {
          text: lines["Beth, when you bring it back"],
          choices: [
            { says: "Return Gordon", take: [log], after: lines["Beth, once she has it back"] },
          ],
        },
      ],
    },
    {
      island: MONUMENT,
      steps: [
        {
          text: lines["The Docent, leaving"],
          choices: [
            {
              says: "Watch until morning",
              after: lines["The night at the statue"],
              unseen: true,
              morning: true,
              next: 1,
            },
            { says: "Skip to morning", morning: true, next: 1 },
          ],
        },
        {
          text: lines["The Docent, in the morning"],
          choices: [
            { says: "Tell the truth", after: lines["The Docent, told the truth"] },
            { says: "Say that nothing happened", after: lines["The Docent, told no"] },
          ],
        },
      ],
    },
    {
      island: "Lesser Arcadia",
      steps: [
        {
          text: lines["Demeter, on the piers"],
          choices: [
            { says: "Sign for seven", after: lines["Demeter, if the count says seven"] },
            { says: "Sign for six", after: lines["Demeter, if the count says six"] },
          ],
        },
      ],
    },
    { island: "Sabot", keepAsking: true, steps: [crate] },
    {
      island: OLD_MAN,
      keepAsking: true,
      afterClaim: { text: lines["Lewis, if the island is already yours"], choices: [apology] },
      steps: [
        { text: lines["Lewis, asking"], choices: [apology] },
        {
          speaker: tree,
          text: lines["The tree"],
          choices: [
            {
              says: "Tell it to stop",
              after: lines["The tree, told to stop"],
              picture: {
                path: "outcomes/reasonable-sea/evening.jpg",
                description: "Lewis rests beside his saw as the tree sees its first evening.",
              },
              log: lines["Lewis, if it stops"],
            },
            {
              says: "Tell it to carry on",
              after: lines["The tree, told to carry on"],
              log: lines["Lewis, if it carries on"],
            },
          ],
        },
      ],
    },
    {
      island: "Widow's Kettle",
      keepAsking: true,
      steps: [
        {
          text: lines["Lisa, giving the necklace"],
          choices: [{ says: "Take the necklace", give: [necklace], next: 1 }],
        },
        {
          where: "anywhere",
          speaker: gold,
          text: lines["The necklace, aboard"],
          instead: (g, id) =>
            nearLisa(g, id)
              ? {
                  where: "anywhere",
                  speaker: gold,
                  text: lines["The necklace, too close"],
                  choices: [
                    {
                      says: toss,
                      take: [necklace],
                      next: 2,
                      log: lines["The necklace, washed up"],
                    },
                  ],
                }
              : undefined,
          choices: [
            {
              says: toss,
              take: [necklace],
              after: lines["Lisa, once it is gone"],
              ...(lisa && { who: lisa }),
            },
          ],
        },
        {
          text: lines["The necklace, washed up"],
          days: 1,
          choices: [{ says: "Go back", next: 0 }],
        },
      ],
    },
  ],
  conflict: {
    island: MONUMENT,
    scene: `The Docent asks you up the mountain. The plinth says ${EDEN.inscription}, and then nothing.`,
    text: lines["The Docent, with the chisel"],
    choices: [
      ...inscriptions,
      {
        says: "Leave it blank",
        as: "blank",
        after: spoken(lines["The Docent, once it is blank"], nobody),
        picture: blank,
      },
    ],
  },
  button: {
    at: "conflict",
    says: "CARVE MY NAME ON IT",
    result: "works",
    as: "mine",
    after: spoken(lines["The Docent, once it is your name"], household),
    picture: carved,
  },
  perks: {
    ...Object.fromEntries(Object.keys(EDEN.names).map((as) => [as, localColour])),
    mine: household,
    blank: nobody,
  },
};
