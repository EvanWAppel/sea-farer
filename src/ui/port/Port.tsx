import { useState } from "preact/hooks";
import { moodOn, visitHere } from "../../app/contact";
import { ashoreOn } from "../../app/empire";
import { homeInWords, portInWords } from "../../app/harbour";
import type { PageId } from "../../app/pages";
import { crewCallsIt, officialName } from "../../app/places";
import { ownerOf, shortOf } from "../../app/powers";
import type { Session } from "../../app/session";
import { namesOf } from "../../app/words";
import type { Category } from "../../content/levels";
import { harbourLine, PORT_WORDS } from "../../content/ports";
import { OWNED } from "../../content/power-words";
import { PORT, SITE } from "../../content/text";
import { hamlet } from "../../render/hamlets";
import type { Command, Game } from "../../sim/game";
import { builtAt } from "../../sim/harbour";
import { type Port as Harbour, homeMarket } from "../../sim/market";
import { atHome, openPortHere } from "../../sim/port";
import { outerBand } from "../../sim/regions";
import { islandById } from "../../sim/world";
import { CrewName } from "../CrewName";
import { Ashore } from "../empire/Ashore";
import { Key } from "../keys";
import { Modal } from "../Modal";
import { GreetingPage, Topics } from "../Welcome";
import { Chandler } from "./Chandler";
import { Crew } from "./Crew";
import { Dues } from "./Dues";
import { Market } from "./Market";
import { Picture } from "./Picture";
import { ShipPage } from "./ShipPage";
import { Shore } from "./Shore";
import { UrShop } from "./UrShop";
import { Workshop } from "./Workshop";
import "./port.css";

export interface Props {
  session: Session;
  /** Give an order and show the result at once: the world is stopped while ashore. */
  order: (command: Command) => void;
  onLeave: () => void;
}

/** What the place is like, and whose it is. */
function greeting(game: Game, port: Harbour): string {
  const island = islandById(game.world, port.island);
  const by = ownerOf(game, port.island);
  return [
    harbourLine(outerBand(game, island.region), island.id),
    ...(by ? [OWNED.island(shortOf(by))] : []),
  ].join(" ");
}

/** What the place has too much of, and too little. */
const newsOf = ({ makes, lacks }: Harbour) =>
  `${PORT_WORDS.makes(namesOf(makes))} ${PORT_WORDS.lacks(namesOf(lacks))}`;

/** Home's pages. The market is there once home has one. */
const AT_HOME: readonly PageId[] = ["ship", "crew", "workshop", "market"];
const ABROAD: readonly PageId[] = ["harbour", "crew"];

/** Ashore at home, a holding, an open market or a contact's island. */
export function Port(props: Props) {
  const { game } = props.session;
  if (ashoreOn(game)) return <Ashore {...props} />;
  // Home comes first, even with another harbour in reach.
  const port = atHome(game) ? null : openPortHere(game);
  if (port) return <Abroad {...props} port={port} />;
  const visit = visitHere(game);
  if (!visit) return <Home {...props} />;
  const { island, person } = visit;
  return (
    <Modal class="visit" label={island.name} onClose={props.onLeave}>
      <h2>{island.name}</h2>
      <CrewName says={crewCallsIt(game, island.id)} />
      <GreetingPage game={game} island={island.id} person={person} mood={moodOn(game, island.id)}>
        <Topics game={game} island={island.id} name={person.name} />
        <UrShop game={game} order={props.order} island={island.id} />
        <button type="button" class="primary" data-first onClick={props.onLeave}>
          {PORT.leave} <Key of="F" />
        </button>
      </GreetingPage>
    </Modal>
  );
}

function Home({ session, order, onLeave }: Props) {
  const { game, aside } = session;
  const at = { game, order };
  const market = homeMarket(game);
  const island = islandById(game.world, game.home);
  // The workshop's own tab, kept here so that it is still open after a look at another page.
  const [kind, setKind] = useState<Category | null>(null);
  return (
    <Shore
      game={game}
      island={game.home}
      name={game.player ? SITE.homeNamed(island.name) : PORT.title}
      crew={crewCallsIt(game, game.home)}
      picture={
        <Picture
          place={{ of: "home", island, harbour: builtAt(game), village: hamlet(game, island) }}
          label={homeInWords(game)}
        />
      }
      says={aside ?? PORT.waits}
      pages={AT_HOME.filter((page) => page !== "market" || market)}
      onLeave={onLeave}
    >
      {(page) => (
        <>
          {page === "ship" && <ShipPage {...at} />}
          {page === "crew" && <Crew {...at} />}
          {page === "workshop" && (
            <Workshop {...at} say={(text) => session.tell(text)} kind={kind} onKind={setKind} />
          )}
          {page === "market" && market && (
            <>
              <Market {...at} port={market} />
              <UrShop {...at} island={game.home} />
            </>
          )}
        </>
      )}
    </Shore>
  );
}

function Abroad({ session: { game, aside }, order, onLeave, port }: Props & { port: Harbour }) {
  const at = { game, order };
  return (
    <Shore
      game={game}
      island={port.island}
      name={officialName(game, port.island)}
      crew={crewCallsIt(game, port.island)}
      picture={
        <Picture
          place={{ of: "port", island: islandById(game.world, port.island) }}
          label={portInWords(game, port.island)}
        />
      }
      about={greeting(game, port)}
      says={aside ?? newsOf(port)}
      pages={ABROAD}
      onLeave={onLeave}
    >
      {(page) =>
        page === "harbour" ? (
          <>
            <Market {...at} port={port} />
            <div>
              <UrShop {...at} island={port.island} />
              <Chandler {...at} />
              <Dues {...at} />
            </div>
          </>
        ) : (
          <Crew {...at} />
        )
      }
    </Shore>
  );
}
