import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { aboutOf, type Found, type Place } from "../../app/storage";
import { HULLS } from "../../content/hulls";
import { PLACE } from "../../content/place-words";
import type { Game } from "../../sim/game";
import { Press } from "../Press";
import { Ask } from "./Ask";
import { OpenFile } from "./OpenFile";

/** What there is no undoing, while it is being asked about: to whatever was there at the time. */
type Asking = { of: Found } & ({ what: "delete" } | { what: "replace"; by: Game });

interface Props {
  place: Place;
  found: Exclude<Found, { is: "empty" }>;
  /** Where a copy would go, if there is room for one. */
  spare: Place | null;
  /** Something under the pointer has changed, or is about to. */
  settle: () => void;
  onPlay: () => void;
  onCopy: (to: Place) => void;
  onExport: () => void;
  /** Read a save file, and call back with the game in it if there is one. */
  onRead: (text: string, then: (game: Game) => void) => void;
  onDelete: (was: Found) => void;
  onReplace: (was: Found, by: Game) => void;
}

/** A place with something in it, and what can be done about that. */
export function Kept(props: Props) {
  const { place, found, spare, settle } = props;
  const [more, showMore] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  const row = useRef<HTMLLIElement>(null);

  // The keyboard goes to the safe answer, and then back to what asked.
  const before = useRef(asking);
  useLayoutEffect(() => {
    const was = before.current;
    if (was === asking) return;
    before.current = asking;
    const to = asking ? ".ask [data-first]" : was?.what === "replace" ? ".file input" : ".delete";
    row.current?.querySelector<HTMLElement>(to)?.focus();
  }, [asking]);

  const ask = (next: Asking | null) => {
    settle();
    setAsking(next);
  };
  const nameOf = (what: Found) =>
    what.is === "game" ? PLACE.game(what.about) : PLACE.whatever(place);
  const full = (what: string) => `${what}: ${nameOf(found)}`;

  return (
    <li class="kept" ref={row} data-place={place}>
      <span class="number">{PLACE.name(place)}</span>
      {found.is === "game" ? (
        <Details {...found.about} />
      ) : (
        <p class="bad about">{PLACE.bad(found.why)}</p>
      )}
      {found.is === "game" && !asking && (
        <div class="main">
          <button type="button" class="play" aria-label={full(PLACE.play)} onClick={props.onPlay}>
            {PLACE.play}
          </button>
          <button
            type="button"
            aria-label={full(PLACE.more)}
            aria-expanded={more}
            onClick={() => showMore(!more)}
          >
            {PLACE.more}
          </button>
        </div>
      )}
      {!asking && (more || found.is === "bad") && (
        <div class="more">
          {found.is === "game" && (
            <Press
              can={spare !== null}
              label={full(spare === null ? PLACE.copyNowhere : PLACE.copy(spare))}
              onPress={() => {
                settle();
                props.onCopy(spare as Place);
              }}
            >
              {spare === null ? PLACE.copyNowhere : PLACE.copy(spare)}
            </Press>
          )}
          <button type="button" aria-label={full(PLACE.export)} onClick={props.onExport}>
            {PLACE.export}
          </button>
          <OpenFile
            name={PLACE.replace}
            label={full(PLACE.replace)}
            onOpen={(text) => props.onRead(text, (by) => ask({ what: "replace", of: found, by }))}
          />
          <button
            type="button"
            class="delete"
            aria-label={full(PLACE.delete)}
            onClick={() => ask({ what: "delete", of: found })}
          >
            {PLACE.delete}
          </button>
        </div>
      )}
      {asking?.what === "delete" && (
        <Ask
          question={PLACE.deleteAsk(nameOf(asking.of))}
          yes={PLACE.deleteYes}
          onNo={() => ask(null)}
          onYes={() => {
            settle();
            props.onDelete(asking.of);
            setAsking(null);
          }}
        />
      )}
      {asking?.what === "replace" && (
        <Ask
          question={PLACE.replaceAsk(nameOf(asking.of), PLACE.game(aboutOf(asking.by)))}
          yes={PLACE.replaceYes}
          onNo={() => ask(null)}
          onYes={() => {
            settle();
            props.onReplace(asking.of, asking.by);
            setAsking(null);
          }}
        />
      )}
    </li>
  );
}

function Details(about: Extract<Found, { is: "game" }>["about"]) {
  const when =
    about.played === null
      ? PLACE.playedOnce
      : PLACE.played(
          new Date(about.played).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          }),
        );
  return (
    <div class="about">
      <h3>{about.player ?? about.called}</h3>
      {about.player && <p class="ship-name">{about.called}</p>}
      <p>
        {PLACE.day(about.day)} {PLACE.on(about.planet)}, {HULLS[about.hull].name.toLowerCase()},{" "}
        {PLACE.held(about.regions, about.islands)}.{about.settled && ` ${PLACE.settled}`}
      </p>
      <p class="when">{when}</p>
    </div>
  );
}
