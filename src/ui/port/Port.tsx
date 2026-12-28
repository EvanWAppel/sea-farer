import { ashoreOn } from "../../app/empire";
import type { PageId } from "../../app/pages";
import { ownerOf, shortOf } from "../../app/powers";
import type { Session } from "../../app/session";
import { namesOf } from "../../app/words";
import { harbourLine, PORT_WORDS } from "../../content/ports";
import { OWNED } from "../../content/power-words";
import { PORT } from "../../content/text";
import type { Command, Game } from "../../sim/game";
import type { Port as Harbour } from "../../sim/market";
import { atHome, openPortHere } from "../../sim/port";
import { islandById } from "../../sim/world";
import { Ashore } from "../empire/Ashore";
import { HomeOffice } from "../empire/Buildings";
import { Chandler } from "./Chandler";
import { Crew } from "./Crew";
import { Dues } from "./Dues";
import { Market } from "./Market";
import { ShipPage } from "./ShipPage";
import { Shipyard } from "./Shipyard";
import { Shore } from "./Shore";
import { Stores } from "./Stores";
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
  const ring = game.world.regions[island.region]?.ring;
  if (!ring || ring === "hub") throw new Error(`a harbour in the hub: ${island.name}`);
  const by = ownerOf(game, port.island);
  return [harbourLine(ring, island.id), ...(by ? [OWNED.island(shortOf(by))] : [])].join(" ");
}

/** What the place has too much of, and too little. */
const newsOf = ({ makes, lacks }: Harbour) =>
  `${PORT_WORDS.makes(namesOf(makes))} ${PORT_WORDS.lacks(namesOf(lacks))}`;

const AT_HOME: readonly PageId[] = ["ship", "crew", "yard", "stores", "workshop"];
const ABROAD: readonly PageId[] = ["harbour", "crew"];

/** Ashore: at home, on an island of yours, or in somebody else's harbour, with a market. */
export function Port(props: Props) {
  const { game } = props.session;
  if (ashoreOn(game)) return <Ashore {...props} />;
  // Home comes first, even with another harbour in reach.
  const port = atHome(game) ? null : openPortHere(game);
  return port ? <Abroad {...props} port={port} /> : <Home {...props} />;
}

function Home({ session: { game, aside }, order, onLeave }: Props) {
  const at = { game, order };
  return (
    <Shore
      game={game}
      name={PORT.title}
      says={aside ?? PORT.waits}
      pages={AT_HOME}
      onLeave={onLeave}
    >
      {(page) => (
        <>
          {page === "ship" && <ShipPage {...at} />}
          {page === "crew" && <Crew {...at} />}
          {page === "yard" && <Shipyard {...at} />}
          {page === "stores" && (
            <>
              <Stores {...at} />
              <HomeOffice {...at} />
            </>
          )}
          {page === "workshop" && <Workshop {...at} />}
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
      name={islandById(game.world, port.island).name}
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
