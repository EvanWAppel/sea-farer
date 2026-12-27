import type { ComponentChildren } from "preact";
import { ashoreOn, canLand, nameOf, offersHere, standingOf } from "../app/empire";
import type { Session } from "../app/session";
import { ISLAND_CARD } from "../content/empire-words";
import { SITE } from "../content/text";
import { TRADES } from "../content/trades";
import { atHome, portHere } from "../sim/port";
import { siteInReach } from "../sim/sites";
import type { Game } from "../sim/state";
import { atCoast, type Island, islandById } from "../sim/world";
import { SiteCard } from "./SiteCard";

interface Props {
  session: Session;
  onPort: () => void;
  onClaim: () => void;
}

/** What there is to do right here: somewhere to go ashore or deliver to, an island to claim, or a site. */
export function Harbour({ session, onPort, onClaim }: Props) {
  const { game } = session;
  const offers = offersHere(game);
  const [offer] = offers;
  if (!canLand(game) && !offer) return <Nearby session={session} />;

  const claim = offer && (
    <button type="button" onClick={onClaim}>
      {ISLAND_CARD.claim} (C)
    </button>
  );
  if (!canLand(game)) {
    const able = offers.some((o) => o.bar === null);
    return (
      <Place
        name={nameOf(game, offer?.island ?? 0)}
        about={able ? ISLAND_CARD.ready : ISLAND_CARD.free}
        session={session}
      >
        {claim}
      </Place>
    );
  }
  const holding = ashoreOn(game);
  const port = atHome(game) ? null : portHere(game);
  const name = (holding ?? port) ? nameOf(game, (holding ?? port)?.island ?? 0) : SITE.home;
  const about = holding ? standingOf(game, holding) : port ? SITE.portAbout : SITE.homeAbout;
  return (
    <Place name={name} about={about} session={session}>
      <button type="button" class="primary" onClick={onPort}>
        {SITE.ashore} (F)
      </button>
      {claim}
    </Place>
  );
}

interface PlaceProps {
  name: string;
  about: string;
  session: Session;
  children: ComponentChildren;
}

/** Where the ship is anchored. Working a site there, its mood is what needs watching, so this is brief. */
function Place({ name, about, session, children }: PlaceProps) {
  if (siteInReach(session.game))
    return (
      <>
        <section class="card site brief" aria-label={name}>
          <strong>{name}</strong>
          <div class="ways">{children}</div>
        </section>
        <SiteCard session={session} />
      </>
    );
  return (
    <section class="card site" aria-label={name}>
      <h2>{name}</h2>
      <p>{about}</p>
      <div class="ways">{children}</div>
    </section>
  );
}

/** An island close by that nobody holds, and that somebody could. */
function claimable(game: Game, near: (id: number) => boolean): Island | undefined {
  const { islands, regions } = game.world;
  return islands.find((i) => near(i.id) && regions[i.region]?.ring !== "hub");
}

/** Close to a harbour, an island worth having, or where something aboard wants to go: time to anchor. */
function Nearby({ session }: { session: Session }) {
  const { game } = session;
  const near = (id: number) =>
    !game.ship.anchored && atCoast(islandById(game.world, id), game.ship);
  const due = game.trades.find((t) => t.to !== null && near(t.to));
  const home = near(game.home);
  const held = game.holdings.find((h) => near(h.island));
  const port = home ? undefined : game.world.ports.find((p) => near(p.island));
  if (!due && !home && !held && !port) {
    const free = siteInReach(game) ? undefined : claimable(game, near);
    if (!free) return <SiteCard session={session} />;
    return <Anchor session={session} name={free.name} about={ISLAND_CARD.anchor} />;
  }
  const at = due?.to ?? (home ? undefined : (held?.island ?? port?.island));
  const name = at === undefined ? SITE.home : nameOf(game, at);
  const abroad = held ? standingOf(game, held) : SITE.portAbout;
  const about = home ? SITE.homeAbout : abroad;
  return (
    <Anchor
      session={session}
      label={due ? TRADES[due.id].name : name}
      name={name}
      about={due ? SITE.arrive(TRADES[due.id].name) : about}
    />
  );
}

function Anchor(props: { session: Session; label?: string; name: string; about: string }) {
  const { session, name, label = name, about } = props;
  return (
    <section class="card site" aria-label={label}>
      <h2>{name}</h2>
      <p>{about}</p>
      <button type="button" class="primary" onClick={() => session.toggleAnchor()}>
        {SITE.anchor} (E)
      </button>
    </section>
  );
}
