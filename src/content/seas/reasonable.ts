import { answerHere, available, nearLisa, passHere, validHere } from "../../sim/seas/reasonable";
import { ARCADIA } from "../arcadia";
import type { SeaClaims, Step } from "../claiming";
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
      "I’ll need your name for the register. And if you happen to know his, we’ve left a space.",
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
      "Every morning the island’s only tree is back. Every evening it’s a stack of planks. Lewis keeps his voice down.",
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
    `${sea} · ${port} · ${goods.map((g) => GOODS[g].name).join(", ")}`,
  tree: "The tree",
  gossip: "Gossip",
  offer: "Offer the necklace",
  mangle: "mangle",
  log: "Gordon",
  necklace: "gold necklace",
  present: (name: string, coin: number) => `A present from ${name}. ${coin} coin.`,
  names: {
    [LIGNITE]: "BIG CUTHBERT",
    [BIRCH]: "LONG ANDERS",
    "Lesser Arcadia": "CORNELIUS PENNYFATHER",
    Sabot: "NOT TELLING",
    "Widow's Kettle": "HER HUSBAND",
    [OLD_MAN]: "THE OLD MAN",
    [ARCADIA]: "BRIAN",
  } as Record<string, string>,
  lost: "Back on the beach by morning.",
};
export const neighbours = {
  Herschel: {
    topics: {
      "The statue":
        "That's Big Cuthbert. Forty-one years he dug, and then they brought in a machine to do his job. So he went down on the Monday, right next to it, with a shovel and a cheese sandwich, and he out-dug the bastard. Straight down, right through the disc and out the other side. Won by miles. They found the sandwich.",
      Machines:
        "They'll have a machine down here by spring. You mark me. It'll dig all day, and it won't stop for its dinner, and it won't cough. How's anybody going to know it's working, if it doesn't cough?",
    },
    greetings: {
      won: "I told them. I've been telling them for years, and it was always, yes, Herschel, mind your head, Herschel. Well, it's in stone now. Nobody's going to thank me.",
      lost: "Fine. You've made your choice. That's eighty foot of statue up there, standing on a lie. When he falls on somebody, I'll be stood here.",
      mine: "You've put your name on something that heavy? On top of a mountain? You're braver than me. I won't put my name on a bucket.",
      blank: "Best leave it. We'd only have to change it after the explosion.",
    },
  },
  Beth: {
    topics: {
      "The statue":
        "Long Anders. Ten thousand flapjacks at a sitting, and he'd stand up after. He had an ox called Dude, blue steel all the way through, that could pull the bend out of a river. And my gran said that in thirty years it never once did the fucking washing up.",
      Machines:
        "Dude was different. Dude was family. Dude had a birthday. You show me somebody who's bought their machine a present, and I'll say sorry to the pair of them.",
    },
    greetings: {
      won: "Good. I took the whole yard up to see it. Nobody said anything, and then somebody got out the flapjacks. Dude would've cried, if he'd had the valves.",
      lost: "It's wrong, and I'll say so every time I go past it. I go past it a lot. I've started going the long way round, so that I can go past it.",
      mine: "It's not even a good likeness, you cheeky shit. He's got his arms folded. I've never seen you stand still for long enough to fold anything.",
      blank: "Still Anders, then.",
    },
  },
  Demeter: {
    topics: {
      "The statue":
        "Cornelius Pennyfather, a personal hero. He built a ship that sails itself. No crew, no captain, no wages and, as it turned out, no off switch. It went over the edge dead on time, with Cornelius on the bow, waving. People say he was waving for help. I think that's a very common thing to say.",
      Machines:
        "One hears they're building a machine that can look down on people. Well. It took my family four generations to look down on people the way I do. My father could do it lying in bed. I'd like to see it fucking try.",
    },
    greetings: {
      won: "Naturally. I was never worried. I had the napkins done in March. I've told the harbour, and they're ringing the bells on all seven piers.",
      lost: "I see it's to be mob rule. I shall write to the newspaper, as soon as there is one. I'll sign it 'Disappointed', and everybody will know exactly who that is.",
      mine: "Do you know, I hadn't thought of that. I've looked at that plinth every day for forty years, wondering whose name could possibly be good enough. I'm fucking furious I hadn't thought of that.",
      blank: "A blank. How very Arcadian. Why have an opinion when one can have a view?",
    },
  },
  George: {
    topics: {
      "The statue":
        "He spun straw into gold. One little man, in one night, doing the work of forty weavers! And he said, guess my name and I'll go, and nobody got it. They tried Kevin. They tried Kevin twice. Look at the plinth. He's still winning.",
      Machines:
        "It'll start with the sleeves. It always starts with the sleeves. And you'll think, well, let it have the sleeves, I never liked doing sleeves. Then you come down one morning and it's sitting in your chair.",
    },
    greetings: {
      won: "NOT TELLING. Two hundred years he's kept that up, and you've put it in capitals. He'd be livid. Oh, he'd be absolutely fucking livid. Thank you.",
      lost: "He'll be laughing at us. You can hear it at night, when the looms are off. Tiny little laugh.",
      mine: "So that's what his name was! All this time! I had a list, you know. I'd got as far as the Ds.",
      blank: "He's still winning.",
    },
  },
  Lisa: {
    topics: {
      "The statue":
        "That's the Widow's husband. She cries on our beach most nights. He went out for something, and he said he'd only be a minute, and she won't tell me what it was he went for. I think she's forgotten. I think that's what she's fucking crying about.",
      Machines:
        "If they ever build one that makes this shit faster, we'll drown. I did two bracelets before breakfast this morning, and I wasn't even trying. I was looking for a spoon.",
    },
    greetings: {
      won: "She's been to read it. She stood there a good hour, with her hand on the H. She cried, but you know, she would.",
      lost: "Nobody tell her. I've said that it's shut for cleaning. I've said that it's a very slow cleaner.",
      mine: "She's been to read it, and then she came and asked me what you were like, and did you have all your own teeth. I'd lock your cabin, love.",
      blank:
        "It's for the best. She calls him something else most nights anyway. I've counted four. This way, nobody has to correct her.",
    },
  },
  Lewis: {
    topics: {
      "The statue":
        "It's him. The old man. Before the bark. Look at the shoulders on him. My dad cut him down, and his dad cut him down, and not one of them ever asked how he got there. Don't look at him now. He'll know we've been talking.",
      Machines:
        "A machine could cut him down every day and not feel a thing. It could go home and enjoy its dinner. I haven't tasted a dinner since I took over the saw. Lucky fucking machine.",
    },
    greetings: {
      won: "Now he's up there and down here. That's twice as many of him. I went up to say well done, and I'd still got the saw in my hand. I didn't mean anything by it. I'd just come from work.",
      lost: "Good. Good! He's just a tree, then. He's just a tree, and I'm just a man who goes out every morning and cuts down the same tree. Good.",
      mine: "He's asked who you are. Twenty-two years, and it's the first thing he's ever asked me. I panicked. I said I'd never fucking met you.",
      blank:
        "I think he prefers it blank. I told him this morning, before I started, and he creaked. It wasn't one of his bad ones.",
    },
  },
  Clara: {
    topics: {
      "The statue":
        '"Oh! Isn\'t that Brian? Looks like it here, you know, in the face." She waves a hand at her own.',
      Machines:
        "I expect they'll build one that says hello. I'd like that. It could stand on the jetty and say it to people when I'm doing the hens. And if nobody came, we could say it to each other.",
    },
    greetings: {
      won: "Oh, I am pleased! Brian! I'll do him a cake. I don't know what he likes, so I'll do a plain one, and then he can't be disappointed.",
      lost: "Well, that's nice for them. I did think it was Brian. But they'd been waiting for years and years, and I'd only wanted it since Tuesday.",
      mine: "It looks lovely. You can see it from our beach, if you stand on the cart. Will you be up there long? Only I've done you a dinner.",
      blank:
        "We'll think of it. It's on the tip of my tongue. It'll come to me when I'm doing the hens, things generally do.",
    },
  },
  "The Docent": {
    topics: {
      "The statue":
        "I am asked not to have a view. I have dusted him for nineteen years, and each morning I begin at the left shoe. One gets to know a shoe. I do not have a view.",
      Machines:
        "It is said that a machine could stand here instead. It would not need a coat, or an evening off. I wrote to ask whether it would be lonely. They have replied that they will look into it.",
    },
    greetings: {
      won: "",
      lost: "The register is up to date. For nineteen years there was a space in it, and people would look at the space, and then at me. I find I miss the space.",
      mine: "You have signed the register twice. The second is rather large. I am obliged to dust it, and I have had to ask for a ladder.",
      blank:
        "I have kept you a seat. It faces him. Most things do. You need not say anything. Most people find that they would like to, and then that they would rather not.",
    },
  },
};
export const lines = {
  "Clara, with the tablecloth":
    "I've brought the good one, for surrendering. It was my mother's, and it only comes out for funerals and the vicar. Now, I've never done this before, so you'll have to tell me. Do you kneel, or do I? Shall we both? Only mind the corner, there's a jug on it.",
  "Clara, afterwards":
    "There. That was nice. I'll let the others know you're coming. They'll want something doing first, I should think, they've each got some little thing that's bothering them. Or you could just pay them. People do like money. But it's not as friendly, is it?",
  "Herschel, with the apology":
    "This is for afterwards. 'To whom it may concern, sorry about the noise.' Thirty years I've been getting that right. There used to be a bit about the windows, but there won't be any windows, so I took it out. I've left the date blank. It wants a witness, and everybody I know is going to be in it. Sign there.",
  "Herschel, once it is signed":
    "Thank God, now somebody else is responsible for all of these lives.",
  "Beth, on the log":
    "Four thousand and eleven. There should be four thousand and twelve. I've been round twice with a lamp, and I know which it is. Third row, near the end, bit of a lean on him. His name's Gordon. I don't name all of them. I'm not mad.",
  "Herschel, about the log":
    "That's not a log, that's a ceiling. It's been a ceiling since the wet spring, and it's all there is between my bed and a good part of this mountain. I'm not saying it isn't hers. Bring me something else to hold it up and you can have the bloody thing.",
  "Beth, once she has it back":
    "You smell of coal, Gordon. Look at the state of you. He's had you indoors. Right. You'll do. And you went all that way for a log, and you never laughed. You did, but you turned round first. So the island's yours, and don't make me count it.",
  "The Docent, leaving":
    "I have not had an evening off since I was appointed. I am told that there is a play. You need only watch him until it is light. He does not do anything. Please tell me if he does anything.",
  "The Docent, in the morning": "Did anything happen?",
  "The Docent, told the truth": "I see. I shall need a second register.",
  "The Docent, told no": "No. It never does.",
  "Demeter, on the piers":
    "Seven piers. It's in the brochure, it's on the plates, and I've said it at dinner in front of people. Now the harbourmaster wants a signature from somebody who's been round and counted. So count them. Not like that, you'll get six.",
  "Demeter, if the count says seven":
    "Seven! In writing! I may frame you. I haven't slept since the brochure came out, you know. My wife says I count in the night. I get as far as six, and then I scream.",
  "Demeter, if the count says six":
    "Let's not be hasty. It's one pier. Nobody was ever hurt by a pier that wasn't there. It's a good deal safer than the other six. What do you want? The island? Fine. Take the fucking island. Seven.",
  "George, on the crate":
    "It came on Tuesday, and there's no note. It's just the right size for one. I put my ear against it, and it's been ticking. No, that's me. I've been ticking. You open it. I'll be behind that wall, and if it asks for me, I've moved.",
  "George, once it is open":
    "It's a mangle. You turn the handle. A person does, with their arm. I've been sleeping in a boat for a week because of a fucking mangle. I said goodbye to my mother. Take it away, would you? I can't look at it.",
  "Lewis, asking":
    "Twenty-two years I've taken a saw to him, every day, and every morning he's back, and he's never said one word about it. I could stand it if he'd shout. I can't go and ask, he knows my voice. You do it. Just tell him we're sorry. Say it was my cousin.",
  "The tree":
    "Huh? What do you mean, sorry? I thought I was being helpful. Do they want me to stop?",
  "The tree, told to stop":
    "Right you are. I'll just stand about, then. I've never seen an evening, I'm told they're nice. And you do hear things, standing about. Did you hear about the king who's two-thirds god?",
  "Lewis, if it stops":
    "Thank god. Now I can do something with my life. Maybe have a family. Or get a real job!",
  "The tree, told to carry on":
    "Lovely. Same time tomorrow, then. And tell him he's getting ever so good at it. He was all elbows when he started, poor lad, and he used to shut his eyes.",
  "Lewis, if it carries on": "Oh that has got to be even worse!",
  "Lisa, giving the necklace":
    "You've come all this way, have a necklace. Stand still, it takes two of us. There. Oh, it suits you. No, you can't give it back. That's what suits me. And if it happened to go over the side, a good long way from here, I don't suppose I'd ask.",
  "Anybody offered it":
    "Oh no. No, no. I've still got the last one. It was under the bed, and now it's under the floor, and we're all sleeping in the kitchen.",
  "Lisa, once it is gone":
    "Sank, did it? Straight down? Not so much as a bob? You beautiful bastard. That was my grandmother's, and her grandmother's, and there wasn't a straight neck in the family. Have the island. Have a bracelet.",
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
const localColour = {
  name: "Local Colour",
  does: "Best prices or presents from the winning island. The others sulk for a while.",
};
const carved = {
  path: "outcomes/reasonable-sea/carved.jpg",
  description: "The Docent looks up at the new name above a chisel and fresh chips of stone.",
};
const blank = {
  path: "outcomes/reasonable-sea/blank.jpg",
  description: "The Docent keeps an empty chair for you facing the blank plinth.",
};
type Inscription = { as: string; says: string; picture: typeof carved };
const inscriptions = Object.entries(EDEN.names).map(([as, says]) => ({
  as,
  says,
  picture: carved,
})) as [Inscription, ...Inscription[]];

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
          more: "George has a crate at Sabot.",
          choices: [
            { says: "Prop up the roof and take Gordon", take: [mangle], give: [log], next: 2 },
          ],
        },
        {
          text: lines["Beth, on the log"],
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
              after:
                "The Weeping Widow climbs the plinth. The lantern goes out. Noises. She calls him by three different names. You wish you hadn't heard.",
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
            { says: "No.", after: lines["The Docent, told no"] },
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
      afterClaim: { text: EDEN.tree, choices: [apology] },
      steps: [
        { text: lines["Lewis, asking"], choices: [apology] },
        {
          speaker: tree,
          text: lines["The tree"],
          choices: [
            {
              says: "Stop",
              after: lines["The tree, told to stop"],
              picture: {
                path: "outcomes/reasonable-sea/evening.jpg",
                description: "Lewis rests beside his saw as the tree sees its first evening.",
              },
              log: lines["Lewis, if it stops"],
            },
            {
              says: "Carry on",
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
          text: necklace,
          instead: (g, id) =>
            nearLisa(g, id)
              ? {
                  where: "anywhere",
                  text: necklace,
                  choices: [{ says: toss, take: [necklace], next: 2, log: EDEN.lost }],
                }
              : undefined,
          choices: [{ says: toss, take: [necklace], after: lines["Lisa, once it is gone"] }],
        },
        { text: EDEN.lost, days: 1, choices: [{ says: "Go back", next: 0 }] },
      ],
    },
  ],
  conflict: {
    island: MONUMENT,
    scene: "The Docent asks you up the mountain. He has a chisel.",
    text: EDEN.inscription,
    choices: [...inscriptions, { says: "Leave it blank", as: "blank", picture: blank }],
  },
  button: {
    at: "conflict",
    says: "CARVE MY NAME ON IT",
    result: "works",
    as: "mine",
    picture: carved,
  },
  perks: {
    ...Object.fromEntries(inscriptions.map((a) => [a.as, localColour])),
    mine: { name: "Household Name", does: "Strangers know your name and charge a little more." },
    blank: {
      name: "Nobody in Particular",
      does: "Everybody still likes you. The Docent keeps you a seat.",
    },
  },
};
