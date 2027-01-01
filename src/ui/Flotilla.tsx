import type { ComponentChildren } from "preact";
import { useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { type BoatLog, boatLog } from "../app/flotilla";
import { officialName, officialRegion } from "../app/places";
import type { Session } from "../app/session";
import { FLOTILLA as W } from "../content/flotilla";
import { HULLS } from "../content/hulls";
import { SHIPPING } from "../content/shipping-words";
import { SHIP } from "../content/text";
import { levelOf, progressOf } from "../sim/experience";
import { regionOf } from "../sim/regions";
import { rank } from "../sim/roster";
import type { Game } from "../sim/state";
import { isLow } from "./Condition";
import { Icon } from "./Icon";
import { paper } from "./paper";
import { FlagshipWatch, ShipDetails } from "./ShipCard";
import { tighten, useScrolls } from "./scrolls";
import "./flotilla.css";

interface Props {
  session?: Session;
  game: Game;
  selected: number | null | undefined;
  onSelect: (id: number | null) => void;
  summary?: ComponentChildren;
  wide?: boolean;
}

function Pennant() {
  return (
    <svg
      class="flotilla-mark"
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M7 24V3m0 2c9-5 13 5 23 1l-6 6 4 4c-7 3-14-6-21-1Z" />
      <path d="M7 8c7-4 10 3 16 2l-2.5 2.5C16 12 12 9 7 12Z" stroke="none" fill="currentColor" />
      <path d="M2 24q3 2 6 0t6 0t6 0t6 0t4 0M6 28q2 1 5 0t6 0t6 0" />
    </svg>
  );
}

function Strip({ share }: { share: number | null }) {
  return (
    <span class="flotilla-strip" aria-hidden="true" data-unused={share === null || undefined}>
      {share !== null && <span style={{ width: W.percent(Math.min(1, Math.max(0, share))) }} />}
    </span>
  );
}

function Experience({
  name,
  xp,
  standing = rank(xp),
  origin,
}: {
  name: string;
  xp: number;
  standing?: ReturnType<typeof rank>;
  origin?: string | undefined;
}) {
  return (
    <div class="flotilla-rank">
      <span>
        {name}
        {origin && <small>{origin}</small>}
      </span>
      <span>
        {W.level(standing.level)}
        <Strip share={standing.share} />
      </span>
      <span>{W.experience(xp)}</span>
    </div>
  );
}

function Details({
  game,
  row,
  session,
}: {
  game: Game;
  row: BoatLog;
  session: Session | undefined;
}) {
  const { captain } = row;
  return (
    <div class="flotilla-log">
      <div>
        {SHIPPING.destination} · {row.port}
      </div>
      {row.orders && <div>{row.orders}</div>}
      {session ? (
        <ShipDetails session={session} />
      ) : (
        <div>
          {SHIP.hold} · {row.cargo}
        </div>
      )}
      {row.id === null && (
        <>
          <Experience
            name={W.player}
            xp={game.xp}
            standing={{ level: levelOf(game), share: progressOf(game) }}
          />
          <Experience name={W.title} xp={game.flotilla?.xp ?? 0} />
        </>
      )}
      <Experience name={row.id === null ? W.flagship : W.ship} xp={row.xp} />
      {captain && (
        <Experience
          name={W.skips(captain.name)}
          xp={captain.xp}
          origin={captain.origin === undefined ? undefined : officialName(game, captain.origin)}
        />
      )}
      {row.crew.length > 0 && <b>{SHIP.crew}</b>}
      {row.crew.map((hand) => (
        <Experience
          key={hand.name}
          name={hand.name}
          xp={hand.xp}
          origin={officialName(game, hand.origin)}
        />
      ))}
    </div>
  );
}

export function watchGauges(row: BoatLog, fleet: boolean) {
  return fleet ? row.gauges : row.gauges.filter((g) => g.share !== null);
}

function ShipRow({ game, row, onSelect, selected, wide, session }: Props & { row: BoatLog }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const { called, progress } = row;
  const select = useRef<HTMLButtonElement>(null);
  const gauges = watchGauges(row, game.captains.length > 0);
  const active = selected === row.id;
  const flagship = row.id === null ? session : undefined;
  useLayoutEffect(() => {
    if (!wide && expanded) select.current?.scrollIntoView({ block: "start" });
  }, [expanded, wide]);
  useLayoutEffect(() => {
    if (!wide && active) select.current?.scrollIntoView({ block: "nearest" });
  }, [active, wide]);
  return (
    <li data-selected={active || undefined} data-flagship={!!flagship || undefined}>
      <button
        ref={select}
        type="button"
        class="flotilla-select"
        aria-label={W.select(called)}
        aria-describedby={`${id}-readings ${id}-activity`}
        aria-pressed={active}
        onClick={() => onSelect(row.id)}
      >
        <span class="flotilla-line">
          <strong data-testid={flagship && "called"} title={called}>
            {called}
          </strong>
          <span>
            <span data-testid={flagship && "class"} title={flagship && HULLS[game.ship.kind].about}>
              {row.hull}
            </span>{" "}
            · {row.drive}
          </span>
        </span>
        <span class="flotilla-readings" id={`${id}-readings`}>
          {gauges.map(({ spot, name, share, value, alarm, hint }) => (
            <span
              key={spot}
              data-low={isLow(spot, share, alarm) || undefined}
              data-spot={flagship && spot}
              data-testid={flagship && spot === "hold" ? "hold" : undefined}
              data-alarm={alarm || undefined}
              title={hint}
            >
              <Icon
                name={
                  spot === "rig"
                    ? row.sailing
                      ? "sails"
                      : "engine"
                    : spot === "gauge"
                      ? "fuel"
                      : spot
                }
              />
              <Strip share={share} />
              <span class="gauge-name">{name}</span>
              <b>{value}</b>
            </span>
          ))}
        </span>
        <span class="flotilla-line" id={`${id}-activity`}>
          <span title={row.activity}>{row.activity}</span>
          {progress !== null && (
            <span class="flotilla-passage" title={W.progress}>
              <Strip share={progress} />
              {W.crossing(progress)}
            </span>
          )}
        </span>
        {wide && !expanded && (
          <span class="flotilla-summary">
            {SHIPPING.destination} · {row.port}
            {row.captain && <span>{W.skips(row.captain.name)}</span>}
            {row.orders && <span>{row.orders}</span>}
          </span>
        )}
      </button>
      <button
        type="button"
        class="flotilla-expand"
        aria-expanded={expanded}
        aria-controls={id}
        aria-label={W.details(called)}
        title={W.details(called)}
        onClick={() => setExpanded(!expanded)}
      />
      {flagship && <FlagshipWatch session={flagship} />}
      <div id={id} hidden={!expanded}>
        {expanded && <Details game={game} row={row} session={flagship} />}
      </div>
    </li>
  );
}

export function Flotilla(props: Props) {
  const { game, wide = false } = props;
  const [open, setOpen] = useState(true);
  const list = useScrolls<HTMLOListElement>(tighten);
  const card = useScrolls<HTMLElement>();
  const id = useId();
  const { flotilla, captains } = game;
  const region = officialRegion(game, flotilla?.region ?? regionOf(game, game.home));
  const xp = flotilla?.xp ?? 0;
  const { level, share } = rank(xp);
  return (
    <section
      ref={card}
      data-testid="flotilla"
      class={wide ? "flotilla flotilla-wide" : "card flotilla"}
      aria-label={W.title}
      style={wide ? undefined : paper("flotilla")}
    >
      {props.summary}
      <button
        type="button"
        class="flotilla-heading"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <Pennant />
        <span title={W.home(region)}>
          <strong>{flotilla?.name ?? W.first}</strong>
          <span>{region}</span>
        </span>
        <span>{W.ships(captains.length + 1)}</span>
        <span title={W.experience(xp)}>
          {W.level(level)}
          <Strip share={share} />
        </span>
      </button>
      <ol id={id} aria-label={W.title} ref={list} hidden={!open}>
        <ShipRow {...props} key="flagship" row={boatLog(game)} />
        {captains.map((c) => (
          <ShipRow {...props} key={c.id} row={boatLog(game, c)} />
        ))}
      </ol>
    </section>
  );
}
