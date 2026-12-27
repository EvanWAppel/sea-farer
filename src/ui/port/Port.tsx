import { ashoreOn } from "../../app/empire";
import type { Session } from "../../app/session";
import { namesOf } from "../../app/words";
import { harbourLine, PORT_WORDS } from "../../content/ports";
import { PORT } from "../../content/text";
import type { Command, Game } from "../../sim/game";
import type { Port as Harbour } from "../../sim/market";
import { atHome, portHere } from "../../sim/port";
import { islandById } from "../../sim/world";
import { Ashore } from "../empire/Ashore";
import { Modal } from "../Modal";
import { Chandler } from "./Chandler";
import { Dues } from "./Dues";
import { Market } from "./Market";
import { Stores } from "./Stores";
import { Workshop } from "./Workshop";
import { Yard } from "./Yard";

export interface Props {
  session: Session;
  /** Give an order and show the result at once: the world is stopped while ashore. */
  order: (command: Command) => void;
  onLeave: () => void;
}

/** What the place is like. */
function greeting(game: Game, port: Harbour): string {
  const island = islandById(game.world, port.island);
  const ring = game.world.regions[island.region]?.ring;
  if (!ring || ring === "hub") throw new Error(`a harbour in the hub: ${island.name}`);
  return harbourLine(ring, island.id);
}

/** What the place has too much of, and too little. */
const newsOf = ({ makes, lacks }: Harbour) =>
  `${PORT_WORDS.makes(namesOf(makes))} ${PORT_WORDS.lacks(namesOf(lacks))}`;

/** Ashore: at home, with the stores and the workshop, or anywhere else, with a market. */
export function Port({ session, order, onLeave }: Props) {
  const { game, aside } = session;
  if (ashoreOn(game)) return <Ashore session={session} order={order} onLeave={onLeave} />;
  // Home comes first, even with another harbour in reach.
  const port = atHome(game) ? null : portHere(game);
  const name = port ? islandById(game.world, port.island).name : PORT.title;
  return (
    <Modal label={name} class="port" onClose={onLeave}>
      <header>
        <h2>{name}</h2>
        <p>{port ? greeting(game, port) : PORT.waits}</p>
        <button type="button" class="primary" data-first onClick={onLeave}>
          {PORT.leave} (F)
        </button>
      </header>
      {port ? (
        <>
          <Market game={game} port={port} order={order} />
          <div>
            <p class="said" role="status" data-testid="said">
              {aside ?? newsOf(port)}
            </p>
            <Chandler game={game} order={order} />
            <Dues game={game} order={order} />
          </div>
        </>
      ) : (
        <>
          <div>
            {aside && (
              <p class="said" role="status" data-testid="said">
                {aside}
              </p>
            )}
            <Dues game={game} order={order} />
            <Stores game={game} order={order} />
            <Yard game={game} order={order} />
          </div>
          <Workshop game={game} order={order} />
        </>
      )}
    </Modal>
  );
}
