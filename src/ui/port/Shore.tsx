import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { contactOn, moodOn, strangerGreeting } from "../../app/contact";
import { noteFor, type PageId } from "../../app/pages";
import { officialRegion } from "../../app/places";
import { PAGES } from "../../content/fleet-words";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";
import { islandById } from "../../sim/world";
import { CrewName } from "../CrewName";
import { Tabs } from "../empire/Tabs";
import { Key, Says } from "../keys";
import { Modal } from "../Modal";
import { plateFor } from "../plate";
import { GreetingPage, Topics } from "../Welcome";

interface Props {
  game: Game;
  island: number;
  name: string;
  /** What the crew calls the place, to go once under the name. */
  crew: string;
  /** A drawing of the place, to go across the top. */
  picture: ComponentChildren;
  /** What the place is like. */
  about?: string;
  /** The last thing that was said here, or what is said before anything has been. */
  says: string;
  pages: readonly PageId[];
  /** Added to the name of a page that belongs to somewhere else. */
  elsewhere?: Partial<Record<PageId, string>>;
  onLeave: () => void;
  children: (page: PageId) => ComponentChildren;
}

/** Ashore anywhere: a dialog with a page for each part of the place, and a line for what is said. */
export function Shore(props: Props) {
  const { game, name, crew, picture, about, says, pages, elsewhere, onLeave, children } = props;
  const person = contactOn(game, props.island);
  const [page, setPage] = useState<PageId>(pages[0] as PageId);
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef<EventTarget | null>(null);
  // An order can use up whatever its button was about, and the button goes with it. The keyboard's
  // place then falls to the page. Only then: with the focus past the end of the dialog nothing here
  // has it either, and it isn't ours to take back.
  useEffect(() => {
    if (!(last.current instanceof Element) || last.current.isConnected) return;
    last.current = null;
    if (document.activeElement === document.body) panel.current?.focus();
  });
  const tabs = pages.map((id) => {
    const where = elsewhere?.[id];
    return { id, name: PAGES[id] + (where ? `: ${where}` : ""), note: noteFor(game, id) };
  });
  return (
    <Modal label={name} class="port" onClose={onLeave}>
      <header class="harbour-strip">
        <div
          class="plate"
          style={plateFor(officialRegion(game, islandById(game.world, props.island).region))}
        >
          <h2>{name}</h2>
          <CrewName says={crew} />
        </div>
        {picture}
        <button type="button" class="primary" data-first onClick={onLeave}>
          {PORT.leave} <Key of="F" />
        </button>
      </header>
      {(!person || about) && (
        <p class="shore-news">
          {!person && strangerGreeting(game, props.island)} {about}
        </p>
      )}
      {tabs.length > 1 && <Tabs tabs={tabs} at={page} onPick={setPage} />}
      <p class="said" role="status" data-testid="said">
        <Says text={says} />
      </p>
      <div
        class="page"
        role="tabpanel"
        aria-label={PAGES[page]}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
        tabIndex={0}
        key={page}
        ref={panel}
        onFocusIn={(e) => {
          last.current = e.target;
        }}
      >
        {person && page === pages[0] && (
          <GreetingPage
            game={game}
            island={props.island}
            person={person}
            mood={moodOn(game, props.island)}
          >
            <Topics game={game} island={props.island} name={person.name} />
          </GreetingPage>
        )}
        {children(page)}
      </div>
    </Modal>
  );
}
