import type { ComponentChildren } from "preact";
import { askAshore, visitHere } from "../app/contact";
import { ashoreOn, canLand, offersHere, standingOf } from "../app/empire";
import { crewCallsIt, officialName } from "../app/places";
import { ownerWords } from "../app/powers";
import type { Session } from "../app/session";
import { CLAIM_WORDS } from "../content/claiming";
import { ISLAND_CARD } from "../content/empire-words";
import { OWNED } from "../content/power-words";
import type { PowerId } from "../content/powers";
import { SITE } from "../content/text";
import { TRADES } from "../content/trades";
import { claimCards } from "../sim/claiming";
import { levelOf } from "../sim/harbour";
import { atHome, openPortHere, storesInReach, stowPlan } from "../sim/port";
import { questOn } from "../sim/quests";
import { siteInReach } from "../sim/sites";
import type { Game } from "../sim/state";
import { atCoast, type Island, islandById } from "../sim/world";
import { CrewName } from "./CrewName";
import { Key } from "./keys";
import { Press } from "./Press";
import { paper } from "./paper";
import { Sign } from "./powers/Sign";
import { QuestMark } from "./QuestMark";
import { SiteCard } from "./SiteCard";

const homeName = (game: Game) =>
  game.player ? SITE.homeNamed(officialName(game, game.home)) : SITE.home;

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
  const land = canLand(game);
  const cards = claimCards(game);
  const conflict = cards.find(
    (c) => c.step === "conflict" || c.step === "offer" || c.step === "victims",
  );
  const label = conflict
    ? CLAIM_WORDS.conflict(officialName(game, conflict.island))
    : cards.length
      ? CLAIM_WORDS.pending
      : ISLAND_CARD.claim;
  const ashore = (land || askAshore(game)) && (
    <button type="button" class="primary" onClick={onPort}>
      {SITE.ashore} <Key of="F" />
    </button>
  );
  const claim = (offer || cards.length > 0) && (
    <button type="button" onClick={onClaim}>
      {label} <Key of="C" />
    </button>
  );
  if (!land && !offer)
    return (
      <>
        {claim && (
          <section class="card site" style={paper("claim")}>
            {claim}
          </section>
        )}
        <Nearby session={session} />
      </>
    );
  const visit = visitHere(game);
  if (!land || visit) {
    const able = offers.some((o) => o.bar === null);
    const island = visit?.island.id ?? offer?.island ?? 0;
    const owner = ownerWords(game, island);
    const theirs = owner && [owner.says, ...(able ? [owner.claim] : [])].join(" ");
    return (
      <Place
        island={island}
        name={officialName(game, island)}
        crew={crewCallsIt(game, island)}
        about={theirs ?? (able ? ISLAND_CARD.ready : ISLAND_CARD.free)}
        owner={owner}
        session={session}
      >
        {ashore}
        {claim}
      </Place>
    );
  }
  const holding = ashoreOn(game);
  const port = atHome(game) ? null : openPortHere(game);
  const owner = !holding && port ? ownerWords(game, port.island) : null;
  const at = (holding ?? port)?.island;
  const name = at === undefined ? homeName(game) : officialName(game, at);
  const about = holding
    ? standingOf(game, holding)
    : port
      ? (owner?.says ?? SITE.portAbout)
      : SITE.homeAbout;
  return (
    <Place
      island={at ?? game.home}
      name={name}
      level={at === undefined ? levelOf(game).name : undefined}
      crew={crewCallsIt(game, at ?? game.home)}
      about={about}
      owner={owner}
      session={session}
    >
      {ashore}
      <Stow session={session} />
      {claim}
    </Place>
  );
}

/** Puts the whole hold in the stores from here, if there are any that would have it. */
function Stow({ session }: { session: Session }) {
  const depot = storesInReach(session.game);
  if (!depot) return null;
  const fits = stowPlan(session.game, depot).can;
  return (
    <Press can={fits} onPress={() => session.order({ type: "stow" })}>
      {SITE.stow} <Key of="Q" />
    </Press>
  );
}

interface PlaceProps {
  island: number;
  name: string;
  /** What home has been built up to, if this is home. */
  level?: string | undefined;
  /** What the crew calls it, said once under the chart's name. */
  crew: string;
  about: string;
  /** The power that holds it, if one does. */
  owner: { by: PowerId; brief: string } | null;
  session: Session;
  children: ComponentChildren;
}

/** Where the ship is anchored. Working a site there, its mood is what needs watching, so this is brief. */
function Place({ island, name, level, crew, about, owner, session, children }: PlaceProps) {
  const quest = <QuestHere game={session.game} island={island} />;
  if (siteInReach(session.game))
    return (
      <>
        <section class="card site brief" style={paper(name)} aria-label={name}>
          <strong>
            <span>
              {name} {quest}
            </span>
            {level && (
              <small class="level" data-testid="home-level">
                {level}
              </small>
            )}
            {owner && (
              <small class="owner">
                <Sign of={owner.by} /> {owner.brief}
              </small>
            )}
          </strong>
          <div class="ways">{children}</div>
        </section>
        <SiteCard session={session} />
      </>
    );
  return (
    <section class="card site" style={paper(name)} aria-label={name}>
      <div class="place-name">
        <h2>
          {owner && <Sign of={owner.by} />} {name} {quest}
        </h2>
        {level && (
          <strong class="level" data-testid="home-level">
            {level}
          </strong>
        )}
      </div>
      <CrewName says={crew} />
      <p class="remark">{about}</p>
      <div class="ways">{children}</div>
    </section>
  );
}

/** What the chart says by the island's name, and any errand of the ruler's that only shows at anchor. */
function QuestHere({ game, island }: { game: Game; island: number }) {
  const here = claimCards(game).some((c) => c.island === island || c.host === island);
  const quest = questOn(game, islandById(game.world, island)) ?? (here ? "open" : null);
  return quest && <QuestMark of={quest} />;
}

/** An island close by that the player doesn't hold, and could. */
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
    const owner = ownerWords(game, free.id);
    const about = owner ? `${owner.says} ${OWNED.anchor}` : ISLAND_CARD.anchor;
    return (
      <Anchor
        session={session}
        island={free.id}
        name={officialName(game, free.id)}
        crew={crewCallsIt(game, free.id)}
        about={about}
        owner={owner?.by}
      />
    );
  }
  const at = due?.to ?? (home ? undefined : (held?.island ?? port?.island));
  const name = at === undefined ? homeName(game) : officialName(game, at);
  const owner = !held && port ? ownerWords(game, port.island) : null;
  const abroad = held ? standingOf(game, held) : (owner?.says ?? SITE.portAbout);
  const about = home ? SITE.homeAbout : abroad;
  return (
    <Anchor
      session={session}
      island={at ?? game.home}
      label={due ? TRADES[due.id].name : name}
      name={name}
      level={at === undefined ? levelOf(game).name : undefined}
      crew={crewCallsIt(game, at ?? game.home)}
      about={due ? SITE.arrive(TRADES[due.id].name) : about}
      owner={due ? undefined : owner?.by}
    />
  );
}

interface AnchorProps {
  session: Session;
  island: number;
  label?: string;
  name: string;
  /** What home has been built up to, if this is home. */
  level?: string | undefined;
  /** What the crew calls it. */
  crew: string;
  about: string;
  owner?: PowerId | undefined;
}

function Anchor(props: AnchorProps) {
  const { session, island, name, level, crew, label = name, about, owner } = props;
  return (
    <section class="card site" style={paper(name)} aria-label={label}>
      <h2>
        {owner && <Sign of={owner} />} {name} <QuestHere game={session.game} island={island} />
      </h2>
      {level && (
        <strong class="level" data-testid="home-level">
          {level}
        </strong>
      )}
      <p>
        <CrewName says={crew} />
        {about}
      </p>
      <button type="button" class="primary" onClick={() => session.toggleAnchor()}>
        {SITE.anchor} <Key of="E" />
      </button>
    </section>
  );
}
