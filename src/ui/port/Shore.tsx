import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { noteFor, type PageId } from "../../app/pages";
import { PAGES } from "../../content/fleet-words";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";
import { Tabs } from "../empire/Tabs";
import { Modal } from "../Modal";

interface Props {
  game: Game;
  name: string;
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
  const { game, name, about, says, pages, elsewhere, onLeave, children } = props;
  const [page, setPage] = useState<PageId>(pages[0] as PageId);
  const panel = useRef<HTMLDivElement>(null);
  const settled = useRef(false);
  // An order can use up whatever its button was about, and the button goes with it. The keyboard's
  // place then falls to the page, rather than out of the dialog. Not before the dialog has opened.
  useEffect(() => {
    if (settled.current && document.activeElement === document.body) panel.current?.focus();
    settled.current = true;
  });
  const tabs = pages.map((id) => {
    const where = elsewhere?.[id];
    return { id, name: PAGES[id] + (where ? `: ${where}` : ""), note: noteFor(game, id) };
  });
  return (
    <Modal label={name} class="port" onClose={onLeave}>
      <header>
        <h2>{name}</h2>
        {about && <p>{about}</p>}
        <button type="button" class="primary" data-first onClick={onLeave}>
          {PORT.leave} (F)
        </button>
      </header>
      {tabs.length > 1 && <Tabs tabs={tabs} at={page} onPick={setPage} />}
      <p class="said" role="status" data-testid="said">
        {says}
      </p>
      <div
        class="page"
        role="tabpanel"
        aria-label={PAGES[page]}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it
        tabIndex={0}
        key={page}
        ref={panel}
      >
        {children(page)}
      </div>
    </Modal>
  );
}
