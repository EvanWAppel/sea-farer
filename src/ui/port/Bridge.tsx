import { hiringHere } from "../../app/captains";
import { CAPTAIN_WORDS, HIRING } from "../../content/captain-words";
import { Choice } from "../Choice";
import type { Section } from "./section";

/** Whoever is looking for a ship to command in the port here, and which one they could have. */
export function Bridge({ game, order }: Section) {
  const hiring = hiringHere(game);
  if (!hiring) return null;
  const { who, ships } = hiring;
  return (
    <section aria-label={HIRING.title} data-testid="bridge">
      <h3>{HIRING.title}</h3>
      {!who ? (
        <p>{HIRING.nobody}</p>
      ) : (
        <>
          <p>
            <strong>{who.name}</strong> <em>{who.habit}</em>
          </p>
          <p>{who.about}</p>
          <p>
            {CAPTAIN_WORDS.good(who.good)} {CAPTAIN_WORDS.bad(who.bad)}
          </p>
          <p>{who.wages}</p>
          {ships.length === 0 ? (
            <p class="bar-to">{HIRING.noShips}</p>
          ) : (
            <div class="choices one">
              {ships.map(({ which, name, says, condition, bar }) => (
                <Choice
                  key={which}
                  name={name}
                  says={[bar, says, condition].filter(Boolean).join(" ")}
                  can={bar === null}
                  onChoose={() => order({ type: "hire-captain", which })}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
