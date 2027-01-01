import { UR_CONTACTS } from "./ur-gamesh";

export const BIRCH = "Birch Landing";
export const LIGNITE = "Lignite Mountain";
export const MONUMENT = "Monument Island";
export const OLD_MAN = "Island of the Old Man";

export interface Contact {
  island: string;
  former?: string;
  nick?: string;
  scene?: string;
  name: string;
  portrait: string;
  description: string;
  greeting: string;
  accepted?: string;
}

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

export const CONTACTS: readonly Contact[] = [...HOME_CONTACTS, ...UR_CONTACTS];

export const HANDOVER = {
  confirm: "Confirm claim",
  back: "Go back",
  done: "Back aboard",
  pay: "Hand over the supplies and leave a hand here?",
};
