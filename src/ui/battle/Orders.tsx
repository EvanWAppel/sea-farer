import { type Arm, type Order, wayBy } from "../../app/orders";
import { BATTLE } from "../../content/fight-words";
import type { Reach } from "../../sim/battle";
import type { Step, Weapon } from "../../sim/state";
import { Choice } from "../Choice";

/** Moving one step at a time, by key and by button. */
export const STEPS: readonly { step: Step; key: string; code: string }[] = [
  { step: "port", key: "Q", code: "KeyQ" },
  { step: "ahead", key: "W", code: "KeyW" },
  { step: "starboard", key: "E", code: "KeyE" },
];

interface Props {
  orders: readonly Order[];
  /** What there is aboard to fire, and which of it the orders to fire are about. */
  arms: readonly Arm[];
  picked: Weapon;
  reach: readonly Reach[];
  /** Whether it is the player's turn, and nothing is still playing back. */
  live: boolean;
  /** Whose orders they are, if that isn't plain. */
  title: string | null;
  /** Movement that ending the turn now would waste, and who has the next one. */
  unused: number;
  next: string;
  onPick: (by: Weapon) => void;
  onOrder: (order: Order) => void;
  onSail: (way: Reach) => void;
  onEnd: () => void;
}

/** Everything that can be done this turn, each with its key and what it would come to. */
export function Orders(props: Props) {
  const { orders, arms, picked, reach, live, title, unused, next } = props;
  const { onPick, onOrder, onSail, onEnd } = props;
  return (
    <section class="orders" aria-label={title ?? BATTLE.orders} data-live={live}>
      {title && <h3>{title}</h3>}
      <div class="steps">
        {STEPS.map(({ step, key }) => {
          const way = wayBy(reach, step);
          return (
            <Choice
              key={step}
              name={BATTLE[step]}
              hotkey={key}
              says={!live ? BATTLE.waiting : way ? BATTLE.cost(way.cost) : BATTLE.noWay}
              can={live && way !== null}
              onChoose={() => way && onSail(way)}
            />
          );
        })}
      </div>
      {arms.length > 1 && (
        <fieldset class="arms-aboard">
          <legend class="unseen">{BATTLE.arms}</legend>
          {arms.map(({ by, key, name, says }) => (
            <Choice
              key={by}
              name={name}
              hotkey={key}
              says={live ? says : BATTLE.waiting}
              can={live}
              pressed={by === picked}
              onChoose={() => onPick(by)}
            />
          ))}
        </fieldset>
      )}
      <div class="acts">
        {orders.map((o) => (
          <Choice
            key={o.id}
            name={o.name}
            hotkey={o.key}
            says={live ? o.says : BATTLE.waiting}
            can={live && o.can}
            onChoose={() => onOrder(o)}
          />
        ))}
        <Choice
          name={BATTLE.end}
          hotkey="Space"
          says={!live ? BATTLE.waiting : unused > 0 ? BATTLE.endWith(unused) : next}
          can={live}
          primary
          onChoose={onEnd}
        />
      </div>
    </section>
  );
}
