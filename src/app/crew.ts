import { PEOPLE, ROLES, type RoleId, TRAITS } from "../content/crew";
import { CREW_WORDS } from "../content/fleet-words";
import { CREW } from "../content/tuning";
import { PEOPLE_WORDS } from "../content/ur-people";
import { mostHands } from "../sim/fittings";
import { leastHands } from "../sim/handling";
import { daysOwed, rolesOpen, signOnFee, wageOf, willing } from "../sim/people";
import { openPortHere } from "../sim/port";
import { crewMood } from "../sim/seas/edge-water";
import type { Game, Person } from "../sim/state";
import { effectsOf } from "../sim/trades";
import { doingWords, personDoes } from "./ships";

export interface PersonReport {
  role: RoleId;
  name: string;
  /** Their name and what else is true of them. */
  who: string;
  job: string;
  does: string;
  wage: string;
  owed: string;
  /** Set when they have waited long enough to say so. */
  late: string | null;
}

function reportOn(person: Person): PersonReport {
  const { role, name, trait, owed } = person;
  const behind = daysOwed(person);
  return {
    role,
    name,
    who: CREW_WORDS.who(name, TRAITS[trait].about),
    job: ROLES[role].name,
    does: doingWords(personDoes(person)),
    wage: CREW_WORDS.wage(wageOf(person)),
    owed: CREW_WORDS.owed(owed),
    late: behind >= PEOPLE.late ? CREW_WORDS.late(behind, PEOPLE.patience) : null,
  };
}

/** Whoever is looking for a berth here. Nobody can sign on in a port that is shut to the player. */
export const seekerHere = (game: Game): Person | null => {
  const person = openPortHere(game)?.berth?.person;
  return person && willing(game, person) ? person : null;
};

export interface CrewReport {
  cook: string | null;
  hands: number;
  least: number;
  most: number;
  /** Coin a day in all. */
  wages: number;
  eats: number;
  people: PersonReport[];
  seeking: (PersonReport & { fee: string }) | null;
  /** What to say when nobody is looking for a berth. */
  nobody: string;
}

/** Why nobody is looking for a berth here, and whether there is any use in waiting. */
function nobodyHere(game: Game): string {
  if (!openPortHere(game)) return CREW_WORDS.notHere;
  return rolesOpen(game).length > 0 ? CREW_WORDS.nobody : CREW_WORDS.allFound;
}

/** Whoever is aboard, what they do and cost, and whoever would like to be. */
export function crewReport(game: Game): CrewReport {
  const { ship, people } = game;
  const effects = effectsOf(game);
  const seeker = seekerHere(game);
  return {
    cook: crewMood(game) ?? (game.memory.introduced ? PEOPLE_WORDS.aboard : null),
    hands: ship.hands,
    least: leastHands(ship.kind, effects),
    most: mostHands(ship),
    wages: people.reduce((sum, p) => sum + wageOf(p), 0),
    eats: ship.hands * CREW.eats * effects.appetite,
    people: people.map(reportOn),
    seeking: seeker && {
      ...reportOn(seeker),
      fee: CREW_WORDS.fee(signOnFee(seeker, game), wageOf(seeker)),
    },
    nobody: nobodyHere(game),
  };
}

/** Whether anybody has been waiting for their pay long enough to say so. */
export const areUnpaid = ({ people }: Pick<Game, "people">): boolean =>
  people.some((p) => daysOwed(p) >= PEOPLE.late);
