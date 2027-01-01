import { crewReport, type PersonReport } from "../../app/crew";
import { hiring } from "../../app/prices";
import { barWords } from "../../app/trial";
import { CREW_WORDS } from "../../content/fleet-words";
import { PORT_WORDS } from "../../content/ports";
import { Choice } from "../Choice";
import { Press } from "../Press";
import { Bridge } from "./Bridge";
import type { Section } from "./section";

/** Who is aboard: people with names, whoever would like to be one, and the other hands. */
export function Crew({ game, order }: Section) {
  const report = crewReport(game);
  const { hands, least, most, people, wages, eats, seeking, nobody } = report;
  const hire = hiring(game);
  const noneToSpare = barWords(game, { type: "dismiss", role: null });
  return (
    <>
      <section aria-label={CREW_WORDS.title}>
        <h3>{CREW_WORDS.title}</h3>
        {report.cook && <p>{report.cook}</p>}
        {people.length === 0 ? (
          !report.cook && <p>{CREW_WORDS.none}</p>
        ) : (
          <>
            <ul class="recipes people">
              {people.map((person) => (
                <Named
                  key={person.role}
                  person={person}
                  terms={`${person.wage}. ${person.owed}.`}
                  act={CREW_WORDS.payOff}
                  label={CREW_WORDS.payOffName(person.name)}
                  bar={barWords(game, { type: "dismiss", role: person.role })}
                  onAct={() => order({ type: "dismiss", role: person.role })}
                />
              ))}
            </ul>
            <p data-testid="wages">{CREW_WORDS.wages(wages)}</p>
          </>
        )}
      </section>
      <div>
        <section aria-label={CREW_WORDS.seeking} data-testid="seeking">
          <h3>{CREW_WORDS.seeking}</h3>
          {seeking ? (
            <ul class="recipes people">
              <Named
                person={seeking}
                terms={`${seeking.fee}.`}
                act={CREW_WORDS.signOn}
                label={CREW_WORDS.signOnName(seeking.name)}
                bar={barWords(game, { type: "sign-on" })}
                onAct={() => order({ type: "sign-on" })}
              />
            </ul>
          ) : (
            <p>{nobody}</p>
          )}
        </section>
        <Bridge game={game} order={order} />
        <section aria-label={CREW_WORDS.hands}>
          <h3>{CREW_WORDS.hands}</h3>
          <p>
            <span data-testid="hands">{CREW_WORDS.aboard(hands, most)}</span>{" "}
            <span class={hands < least ? "alarm" : ""}>{CREW_WORDS.needs(least)}</span>{" "}
            {CREW_WORDS.eats(eats)}
          </p>
          <div class="choices">
            <Choice
              name={PORT_WORDS.hire}
              says={hire.says}
              can={hire.can}
              onChoose={() => order({ type: "hire" })}
            />
            <Choice
              name={CREW_WORDS.ashore}
              says={noneToSpare ?? CREW_WORDS.ashoreLeaves(hands - 1)}
              can={noneToSpare === null}
              onChoose={() => order({ type: "dismiss", role: null })}
            />
          </div>
        </section>
      </div>
    </>
  );
}

interface NamedProps {
  person: PersonReport;
  /** What they cost. */
  terms: string;
  act: string;
  label: string;
  bar: string | null;
  onAct: () => void;
}

/** Somebody with a name: what they do, what they cost, and the one thing to do about it. */
function Named({ person, terms, act, label, bar, onAct }: NamedProps) {
  const { role, job, who, does, late } = person;
  return (
    <li data-testid={`person-${role}`}>
      <div>
        <strong>{job}</strong> <em>{who}</em>
        <p>{does}</p>
        <p class={late ? "alarm" : ""}>
          {terms} {late}
        </p>
        {bar && <p class="bar-to">{bar}</p>}
      </div>
      <Press label={label} can={bar === null} onPress={onAct}>
        {act}
      </Press>
    </li>
  );
}
