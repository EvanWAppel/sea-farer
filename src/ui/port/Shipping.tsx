import { useRef, useState } from "preact/hooks";
import { captainReport, orderWords } from "../../app/captains";
import {
  type Assignment,
  earlier,
  newDrop,
  type RouteKind,
  type ShippingPort,
  shippingPorts,
  supplyOrder,
  workshopShortfall,
} from "../../app/shipping";
import { fleetOf } from "../../app/ships";
import { whyNot, whyRefused } from "../../app/trial";
import { GOOD_IDS, GOODS, type Good } from "../../content/goods";
import { SHIPPING as W } from "../../content/shipping-words";
import {
  barToDispatch,
  barToOrder,
  dispatchFee,
  dispatchWage,
  missingHands,
} from "../../sim/captains";
import type { Command, Drop, Supply } from "../../sim/state";
import { Bar } from "../Condition";
import { Modal } from "../Modal";
import type { Section } from "./section";
import "./shipping.css";

type Props = Section & { initial: Assignment; close: () => void };

export function Shipping({ game, order, initial, close }: Props) {
  const [pick, select] = useState(initial);
  const [status, say] = useState("");
  const back = useRef<HTMLButtonElement>(null);
  const ports = shippingPorts(game);
  const laid = "which" in pick ? game.laidUp[pick.which] : undefined;
  const captain = "id" in pick ? game.captains.find((c) => c.id === pick.id) : undefined;
  const choose = (ship: Assignment) => {
    select(ship);
    say("");
  };
  function send(command: Command, message: string) {
    const id = game.nextCaptain;
    order(command);
    if (command.type === "dispatch") select({ id });
    say(message);
    back.current?.focus({ preventScroll: true });
  }
  const assign = (route: Supply) => {
    send(
      "which" in pick
        ? { type: "dispatch", which: pick.which, order: route }
        : { type: "order-captain", id: pick.id, order: route },
      W.saved,
    );
  };
  const reason = (route: Supply) => {
    if ("which" in pick) {
      const bar = barToDispatch(game, pick.which, route);
      return bar === "crew-full" ? W.unavailable : bar && whyNot("dispatch", bar);
    }
    if (!captain) return W.unavailable;
    const bar = barToOrder(game, captain, route);
    return bar && whyRefused({ type: "order-captain", id: captain.id, order: route }, bar, game);
  };
  const current = captain?.order?.kind === "supply" ? captain.order : undefined;
  return (
    <Modal label={W.title} class="shipping" onClose={close}>
      <form
        onInput={() => say("")}
        onKeyDown={(e) => e.stopPropagation()}
        onSubmit={(e) => e.preventDefault()}
      >
        <header>
          <h2>{W.title}</h2>
          <p>
            {W.local} · {W.count(game.coin)}
          </p>
          <button type="button" ref={back} data-first onClick={close}>
            {W.close}
          </button>
        </header>
        <div class="dispatch">
          <section class="ships">
            <h3>{W.fleet}</h3>
            <p class="flagship">
              <strong>{game.called}</strong> · {W.flagship}
            </p>
            {fleetOf(game).map((ship) => (
              <button
                key={ship.which}
                type="button"
                aria-pressed={"which" in pick && pick.which === ship.which}
                disabled={ship.how !== "kept" || ship.island !== game.home}
                onClick={() => choose({ which: ship.which })}
              >
                <strong>{ship.called}</strong>
                <span>
                  {ship.place} · {ship.standing}
                </span>
              </button>
            ))}
            {game.captains.map((c) => {
              const report = captainReport(game, c);
              return (
                <button
                  key={`c${c.id}`}
                  type="button"
                  aria-pressed={captain === c}
                  onClick={() => choose({ id: c.id })}
                >
                  <strong>{report.ship}</strong>
                  <span>{W.daily(report.name, report.wage)}</span>
                  <em>{report.where}</em>
                  {c.course && c.order && <strong>{W.paused}</strong>}
                  <span>{report.order}</span>
                  {c.after && (
                    <span>
                      {W.later} · {orderWords(game, c.after)}
                    </span>
                  )}
                </button>
              );
            })}
          </section>
          <section class="instructions">
            <h3>{captain?.called ?? laid?.called}</h3>
            {laid && <p>{W.pay(dispatchFee(laid), dispatchWage(laid), missingHands(laid.ship))}</p>}
            {captain && (current || captain.course) && (
              <div class="route-actions">
                {captain.course && (
                  <button
                    type="button"
                    onClick={() => send({ type: "resume", id: captain.id }, W.resumed)}
                  >
                    {W.resume}
                  </button>
                )}
                {current && (
                  <button
                    type="button"
                    onClick={() =>
                      send({ type: "order-captain", id: captain.id, order: null }, W.removed)
                    }
                  >
                    {W.cancel}
                  </button>
                )}
              </div>
            )}
            <p role="status">{status}</p>
            <Plan
              key={"which" in pick ? `s${pick.which}` : `c${pick.id}`}
              ports={ports.filter((p) => p.local)}
              current={current}
              assigned={!!captain?.order}
              queued={!!captain?.after}
              hire={!!laid}
              assign={assign}
              reason={reason}
            />
          </section>
        </div>
        <section>
          <h3>{W.stock}</h3>
          <div class="ledgers">
            {ports.map((port) => (
              <Ledger key={port.island} port={port} />
            ))}
          </div>
        </section>
      </form>
    </Modal>
  );
}

function Ledger({ port }: { port: ShippingPort }) {
  return (
    <section class="ledger" aria-label={port.name}>
      <div class="shelf-key">
        <strong>
          {port.name}
          {!port.holding && ` · ${W.home}`}
        </strong>
        <span>{W.capacity(port.room)}</span>
      </div>
      {!port.local && <small>{W.away}</small>}
      {port.sites.length > 0 && <p>{port.sites.join(" · ")}</p>}
      <dl>
        {GOOD_IDS.map((g) => (
          <div key={g}>
            <dt>{GOODS[g].name}</dt>
            <dd>{port.stores[g]}</dd>
            <dd>
              <Bar share={port.stores[g] / port.room} alarm={port.stores[g] >= port.room} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface PlanProps {
  ports: ShippingPort[];
  current: Supply | undefined;
  assigned: boolean;
  queued: boolean;
  hire: boolean;
  assign: (route: Supply) => void;
  reason: (route: Supply) => string | null;
}

function Plan({ ports, current, assigned, queued, hire, assign, reason }: PlanProps) {
  const [kind, setKind] = useState<RouteKind>(
    current?.workshop ? "workshop" : current && !current.stops ? "automatic" : "repeat",
  );
  const local =
    current &&
    [current.from, current.to, ...(current.stops ?? []).map((s) => s.island)].every((island) =>
      ports.some((p) => p.island === island),
    );
  const [from, load] = useState(local ? current.from : ports[0]?.island);
  const [stops, change] = useState<Drop[]>(() =>
    local
      ? (current.stops ?? [newDrop(current.to)])
      : ports.slice(1, 2).map((p) => newDrop(p.island)),
  );
  if (from === undefined || ports.length < 2) return <p>{W.available}</p>;
  const destinations = ports.filter((p) => p.island !== from);
  const first = stops[0];
  if (!first) return <p>{W.available}</p>;
  const available = destinations.find((p) => stops.every((s) => s.island !== p.island));
  const selectFrom = (island: number) => {
    change(stops.map((s) => (s.island === island ? { ...s, island: from } : s)));
    load(island);
  };
  const workshop = kind === "workshop";
  const route = supplyOrder(kind, from, stops);
  const site = destinations.find((p) => p.island === first.island);
  const needs = site && workshopShortfall(site.stores);
  const invalid = route?.stops?.some(
    (s) => ![s.amount, s.pickup?.amount ?? 1].every((n) => Number.isSafeInteger(n) && n > 0),
  );
  const bar =
    workshop && (!site?.holding || site.workshop || site.holding.building?.id === "workshop")
      ? W.noWorkshop
      : invalid
        ? W.amountError
        : route && reason(route);
  const willResume = workshop && (queued || (current && !current.workshop));
  return (
    <div class="plan">
      <div class="fields">
        <label>
          {W.mode}
          <select value={kind} onChange={(e) => setKind(e.currentTarget.value as RouteKind)}>
            {Object.entries(W.types).map(([id, text]) => (
              <option key={id} value={id}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <PortPick label={W.loading} id={from} options={ports} choose={selectFrom} />
      </div>
      <p>{workshop ? W.activated : kind === "repeat" ? W.loop : W.auto}</p>
      {kind === "repeat" ? (
        <>
          {stops.map((s, index) => (
            <Stop
              key={s.island}
              index={index}
              stop={s}
              ports={destinations.filter(
                (p) => p.island === s.island || stops.every((other) => other.island !== p.island),
              )}
              update={(next) => change(stops.map((item) => (item === s ? next : item)))}
              move={index === 0 ? null : () => change(earlier(stops, index))}
              remove={stops.length > 1 ? () => change(stops.filter((item) => item !== s)) : null}
            />
          ))}
          {available && (
            <button type="button" onClick={() => change([...stops, newDrop(available.island)])}>
              {W.add}
            </button>
          )}
        </>
      ) : (
        <>
          <PortPick
            label={W.destination}
            id={first.island}
            options={destinations}
            choose={(island) => {
              change(
                stops.map((s, i) =>
                  i === 0
                    ? { ...s, island }
                    : s.island === island
                      ? { ...s, island: first.island }
                      : s,
                ),
              );
            }}
          />
          {workshop && needs && (
            <>
              <strong>{W.short(needs.planks, needs.metal)}</strong>
              <p>{willResume ? W.onResume : W.onFinish}</p>
            </>
          )}
        </>
      )}
      {assigned && !willResume && <em>{W.replace}</em>}
      {bar && <p class="bar-to">{bar}</p>}
      <button
        type="button"
        class="primary"
        disabled={!!bar || !route}
        onClick={() => {
          if (route) assign(route);
        }}
      >
        {hire ? W.hire : W.assign}
      </button>
    </div>
  );
}

function PortPick({
  label,
  id,
  options,
  choose,
}: {
  label: string;
  id: number;
  options: ShippingPort[];
  choose: (id: number) => void;
}) {
  return (
    <label>
      {label}
      <select value={id} onChange={(e) => choose(Number(e.currentTarget.value))}>
        {options.map((p) => (
          <option key={p.island} value={p.island}>
            {p.name}
            {!p.holding && ` · ${W.home}`}
          </option>
        ))}
      </select>
    </label>
  );
}

function Amount({ label, n, set }: { label: string; n: number; set: (amount: number) => void }) {
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        value={n || ""}
        onInput={(e) => set(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

function Stop({
  index,
  stop,
  ports,
  update,
  remove,
  move,
}: {
  index: number;
  stop: Drop;
  ports: ShippingPort[];
  update: (s: Drop) => void;
  move: (() => void) | null;
  remove: (() => void) | null;
}) {
  const { pickup, ...out } = stop;
  const goods = () =>
    GOOD_IDS.map((id) => (
      <option key={id} value={id}>
        {GOODS[id].name}
      </option>
    ));
  return (
    <fieldset>
      <legend>{W.stop(index + 1)}</legend>
      <div class="fields">
        <PortPick
          label={W.destination}
          id={stop.island}
          options={ports}
          choose={(island) => update({ ...stop, island })}
        />
        <label>
          {W.rule}
          <select
            value={stop.target ? "target" : "visit"}
            onChange={(e) => update({ ...stop, target: e.currentTarget.value === "target" })}
          >
            <option value="visit">{W.perVisit}</option>
            <option value="target">{W.target}</option>
          </select>
        </label>
        <label>
          {W.drop}
          <select
            value={stop.good}
            onChange={(e) => update({ ...stop, good: e.currentTarget.value as Good })}
          >
            {goods()}
          </select>
        </label>
        <Amount label={W.amount} n={stop.amount} set={(amount) => update({ ...stop, amount })} />
        <label>
          {W.back}
          <select
            value={pickup?.good ?? ""}
            onChange={(e) => {
              const good = e.currentTarget.value as Good | "";
              update(
                good ? { ...out, pickup: { good, amount: pickup?.amount ?? W.quantity } } : out,
              );
            }}
          >
            <option value="">{W.noPickup}</option>
            {goods()}
          </select>
        </label>
        {pickup && (
          <Amount
            label={W.pickup}
            n={pickup.amount}
            set={(amount) => update({ ...out, pickup: { ...pickup, amount } })}
          />
        )}
      </div>
      {move && (
        <button type="button" onClick={move}>
          {W.earlier}
        </button>
      )}
      {remove && (
        <button type="button" onClick={remove}>
          {W.remove}
        </button>
      )}
    </fieldset>
  );
}
