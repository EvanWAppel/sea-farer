import { type Order, type targetsFor, wayBy } from "../../app/orders";
import { BATTLE } from "../../content/fight-words";
import type { Reach } from "../../sim/battle";
import type { Step, Target } from "../../sim/state";
import { Choice } from "../Choice";

/** Moving one step at a time, by key and by button. */
export const STEPS: readonly { step: Step; key: string; code: string }[] = [
  { step: "port", key: "Q", code: "KeyQ" },
  { step: "ahead", key: "W", code: "KeyW" },
  { step: "starboard", key: "E", code: "KeyE" },
];

interface Props {
  orders: readonly Order[];
  targets: ReturnType<typeof targetsFor>;
  picked: Target;
  reach: readonly Reach[];
  /** Whether it is the player's turn, and nothing is still playing back. */
  live: boolean;
  /** Whose orders they are, if that isn't plain. */
  title: string | null;
  /** What ending the turn now would waste, and lead to. */
  ending: { name: string; says: string };
  unused: string;
  onPick: (target: Target) => void;
  onOrder: (order: Order) => void;
  onSail: (way: Reach) => void;
  onEnd: () => void;
}

/** Show a special order once, without moving focus or following later turns. */
function showOrder(acts: HTMLDivElement | null) {
  acts?.firstElementChild?.scrollIntoView({ block: "nearest" });
}

/** Everything that can be done this turn, each with its key and what it would come to. */
export function Orders(props: Props) {
  const { orders, targets, picked, reach, live, title, ending } = props;
  const { onPick, onOrder, onSail, onEnd } = props;
  return (
    <section class="orders" aria-label={title ?? BATTLE.orders} data-live={live}>
      <div class="order-list">
        {title && <h3>{title}</h3>}
        <div class="order-label">{BATTLE.steer}</div>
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
        <fieldset class="arms-aboard">
          <legend class="order-label">{BATTLE.arms}</legend>
          {targets.map(({ target, key, name }) => (
            <Choice
              key={target}
              name={name}
              hotkey={key}
              can={live}
              pressed={target === picked}
              onChoose={() => onPick(target)}
            />
          ))}
        </fieldset>
        <div class="order-label">{BATTLE.instead}</div>
        <div
          class="acts"
          ref={orders[0]?.id === "tend" || orders[0]?.id === "stop" ? showOrder : null}
        >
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
        </div>
      </div>
      <Choice
        name={ending.name}
        hotkey="Space"
        says={live ? [ending.says, props.unused].join(". ") : BATTLE.waiting}
        can={live}
        primary
        onChoose={onEnd}
      />
    </section>
  );
}
