import type { Session } from "../app/session";
import { SITE } from "../content/text";
import { TRADES } from "../content/trades";
import { atHome, inPort, portHere } from "../sim/port";
import { siteInReach } from "../sim/sites";
import { atCoast, islandById } from "../sim/world";
import { SiteCard } from "./SiteCard";

interface Props {
  session: Session;
  onPort: () => void;
}

/** What there is to do right here: a harbour to go ashore at, somewhere to deliver, or a site. */
export function Harbour({ session, onPort }: Props) {
  const { game } = session;
  const nameOf = (island: number) => islandById(game.world, island).name;

  if (inPort(game)) {
    const port = atHome(game) ? null : portHere(game);
    const name = port ? nameOf(port.island) : SITE.home;
    const ashore = (
      <button type="button" class="primary" onClick={onPort}>
        {SITE.ashore} (F)
      </button>
    );
    // Working a site from the harbour, its mood is what needs watching.
    if (siteInReach(game))
      return (
        <>
          <section class="card site brief" aria-label={name}>
            <strong>{name}</strong>
            {ashore}
          </section>
          <SiteCard session={session} />
        </>
      );
    return (
      <section class="card site" aria-label={name}>
        <h2>{name}</h2>
        <p>{port ? SITE.portAbout : SITE.homeAbout}</p>
        {ashore}
      </section>
    );
  }

  // Close to a harbour, or to where something aboard wants to go: anchoring is what's left to do.
  const near = (id: number) =>
    !game.ship.anchored && atCoast(islandById(game.world, id), game.ship);
  const due = game.trades.find((t) => t.to !== null && near(t.to));
  const home = near(game.home);
  const port = home ? undefined : game.world.ports.find((p) => near(p.island));
  if (!due && !home && !port) return <SiteCard session={session} />;
  const at = due?.to ?? port?.island;
  const name = at === undefined ? SITE.home : nameOf(at);
  const about = port ? SITE.portAbout : SITE.homeAbout;
  return (
    <section class="card site" aria-label={due ? TRADES[due.id].name : name}>
      <h2>{name}</h2>
      <p>{due ? SITE.arrive(TRADES[due.id].name) : about}</p>
      <button type="button" class="primary" onClick={() => session.toggleAnchor()}>
        {SITE.anchor} (E)
      </button>
    </section>
  );
}
