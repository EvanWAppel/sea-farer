import { useEffect, useRef, useState } from "preact/hooks";
import { ashoreOn, eachEats, handsWanted, nameOf, worstOn } from "../../app/empire";
import { ASHORE, EMPIRE, STAGE_WORDS, WORST } from "../../content/empire-words";
import { HULLS } from "../../content/hulls";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";
import { depotHere } from "../../sim/holdings";
import { inPort, portHere } from "../../sim/port";
import type { Holding } from "../../sim/state";
import { Choice } from "../Choice";
import { Modal } from "../Modal";
import { Chandler } from "../port/Chandler";
import { Dues } from "../port/Dues";
import { Market } from "../port/Market";
import type { Props } from "../port/Port";
import { Stores } from "../port/Stores";
import type { Section } from "../port/section";
import { Workshop } from "../port/Workshop";
import { Buildings } from "./Buildings";
import { Stability } from "./Stability";
import { type Tab, Tabs } from "./Tabs";

type Page = keyof typeof ASHORE.tabs;

/** Ashore on an island you hold: its stores, its hands and its buildings, and its market if it has one. */
export function Ashore({ session, order, onLeave }: Props) {
  const { game, aside } = session;
  const [page, setPage] = useState<Page>("island");
  const holding = ashoreOn(game);
  if (!holding) throw new Error("this island isn't yours");
  const { island } = holding;
  const port = portHere(game);
  const workshop = depotHere(game)?.workshop === true;
  const pages: Page[] = ["island", ...(port ? (["harbour"] as const) : [])];
  if (workshop) pages.push("workshop");
  // A narrow channel can put somebody else's market in reach as well.
  const tabs: Tab<Page>[] = pages.map((id) => {
    const elsewhere = id === "harbour" && port && port.island !== island;
    return { id, name: ASHORE.tabs[id] + (elsewhere ? `: ${nameOf(game, port.island)}` : "") };
  });
  /** Gone from here first, or there would be nowhere for the page to be about. */
  const letGo = () => {
    onLeave();
    order({ type: "abandon", island });
  };
  return (
    <Modal label={nameOf(game, island)} class="port ashore" onClose={onLeave}>
      <header>
        <h2>{nameOf(game, island)}</h2>
        <p>{PORT.waits}</p>
        <button type="button" class="primary" data-first onClick={onLeave}>
          {PORT.leave} (F)
        </button>
      </header>
      {tabs.length > 1 && <Tabs tabs={tabs} at={page} onPick={setPage} />}
      {aside && (
        <p class="said wide" role="status" data-testid="said">
          {aside}
        </p>
      )}
      {page === "island" && (
        <>
          <div>
            <Stores game={game} order={order} />
            <Garrison game={game} holding={holding} order={order} />
            <LetGo port={port?.island === island} onLetGo={letGo} />
          </div>
          <div>
            <HowItStands game={game} holding={holding} />
            <Buildings game={game} holding={holding} order={order} />
            {inPort(game) && !port && <Ship game={game} order={order} />}
          </div>
        </>
      )}
      {page === "harbour" && port && (
        <>
          <Market game={game} port={port} order={order} />
          <div>
            <Ship game={game} order={order} />
          </div>
        </>
      )}
      {page === "workshop" && (
        <div class="wide">
          <Workshop game={game} order={order} />
        </div>
      )}
    </Modal>
  );
}

/** What any harbour does. */
function Ship({ game, order }: Section) {
  return (
    <>
      <Chandler game={game} order={order} />
      <Dues game={game} order={order} />
    </>
  );
}

type OnIsland = Section & { holding: Holding };

function HowItStands({ game, holding }: { game: Game; holding: Holding }) {
  return (
    <section aria-label={ASHORE.standing}>
      <h3>{ASHORE.standing}</h3>
      <p class="stands">
        <strong data-testid="stage">{STAGE_WORDS[holding.stage]}</strong>
        <span>
          {EMPIRE.stability} {EMPIRE.outOf(holding.stability)}
        </span>
      </p>
      <Stability at={holding.stability} stage={holding.stage} />
      <p data-testid="worst">{worstOn(game, holding)?.says ?? WORST.none}</p>
    </section>
  );
}

/** Hands ashore, and moving them between here and the boat. */
function Garrison({ game, holding, order }: OnIsland) {
  const { garrison } = holding;
  const { hands, kind } = game.ship;
  const full = hands >= HULLS[kind].maxHands;
  return (
    <section aria-label={ASHORE.hands}>
      <h3>{ASHORE.hands}</h3>
      <p>
        <span data-testid="garrison">
          {ASHORE.handsAbout(garrison, handsWanted(game, holding))}
        </span>{" "}
        {ASHORE.eats(eachEats(game, holding))}
      </p>
      <div class="choices">
        <Choice
          name={ASHORE.land}
          says={hands > 1 ? ASHORE.landLeaves(hands - 1) : ASHORE.landLast}
          can={hands > 1}
          onChoose={() => order({ type: "station", hands: 1 })}
        />
        <Choice
          name={ASHORE.takeBack}
          says={
            garrison === 0
              ? ASHORE.takeNobody
              : full
                ? ASHORE.takeFull
                : ASHORE.takeLeaves(garrison - 1)
          }
          can={garrison > 0 && !full}
          onChoose={() => order({ type: "station", hands: -1 })}
        />
      </div>
    </section>
  );
}

/** Asks twice, since there is no getting it back. The keyboard starts on the safe answer. */
function LetGo({ port, onLetGo }: { port: boolean; onLetGo: () => void }) {
  const [asked, setAsked] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const was = useRef(asked);
  useEffect(() => {
    if (was.current !== asked) button.current?.focus();
    was.current = asked;
  }, [asked]);
  if (!asked)
    return (
      <button type="button" class="let-go" key="ask" ref={button} onClick={() => setAsked(true)}>
        {ASHORE.letGo}
      </button>
    );
  return (
    <section class="let-go" aria-label={ASHORE.letGo}>
      <p>{port ? ASHORE.letGoPort : ASHORE.letGoAbout}</p>
      <button type="button" class="primary" ref={button} onClick={() => setAsked(false)}>
        {ASHORE.keep}
      </button>{" "}
      <button type="button" onClick={onLetGo}>
        {ASHORE.letGoSure}
      </button>
    </section>
  );
}
