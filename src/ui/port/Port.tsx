import type { Session } from "../../app/session";
import { MARKET, PORT } from "../../content/text";
import type { Command } from "../../sim/game";
import { atHome, portHere } from "../../sim/port";
import { islandById } from "../../sim/world";
import { Modal } from "../Modal";
import { Chandler } from "./Chandler";
import { Dues } from "./Dues";
import { Market } from "./Market";
import { Stores } from "./Stores";
import { Workshop } from "./Workshop";
import { Yard } from "./Yard";

interface Props {
  session: Session;
  /** Give an order and show the result at once: the world is stopped while ashore. */
  order: (command: Command) => void;
  onLeave: () => void;
}

/** Ashore: at home, with the stores and the workshop, or anywhere else, with a market. */
export function Port({ session, order, onLeave }: Props) {
  const { game, aside } = session;
  // Home comes first, even with another harbour in reach.
  const port = atHome(game) ? null : portHere(game);
  const name = port ? islandById(game.world, port.island).name : PORT.title;
  return (
    <Modal label={name} class="port" onClose={onLeave}>
      <header>
        <h2>{name}</h2>
        <p>{port ? MARKET.waits : PORT.waits}</p>
        <button type="button" class="primary" data-first onClick={onLeave}>
          {PORT.leave} (F)
        </button>
      </header>
      {port ? (
        <>
          <Market game={game} port={port} order={order} />
          <div>
            <p class="said" role="status" data-testid="said">
              {aside ?? MARKET.quiet}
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
