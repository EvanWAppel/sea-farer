import { change, MOTIONS, PALETTE_IDS, TEXT_SIZES } from "../../app/settings";
import { SETTINGS } from "../../content/settings-words";
import { useSettings } from "./useSettings";

const WORDS = SETTINGS.looks;

/** How large the words are, how much moves, and what colours and patterns things have. */
export function Looks() {
  const { text, motion, palette, strong } = useSettings();
  return (
    <section>
      <h3>{WORDS.title}</h3>
      <Ways
        name="text"
        legend={WORDS.text}
        ways={TEXT_SIZES}
        at={text}
        says={WORDS.percent}
        onPick={(to) => change({ text: to })}
      />
      <Ways
        name="motion"
        legend={WORDS.motion}
        ways={MOTIONS}
        at={motion}
        says={(id) => WORDS.motions[id]}
        onPick={(to) => change({ motion: to })}
      />
      <Ways
        name="palette"
        legend={WORDS.colours}
        ways={PALETTE_IDS}
        at={palette}
        says={(id) => WORDS.palettes[id]}
        onPick={(to) => change({ palette: to })}
      />
      <label>
        <input
          type="checkbox"
          checked={strong}
          onChange={(e) => change({ strong: e.currentTarget.checked })}
        />
        {WORDS.strong}
      </label>
    </section>
  );
}

interface WaysProps<Way> {
  name: string;
  legend: string;
  ways: readonly Way[];
  at: Way | null;
  says: (way: Way) => string;
  onPick: (way: Way) => void;
}

/** One of a few. */
export function Ways<Way extends string | number>(props: WaysProps<Way>) {
  const { name, legend, ways, at, says, onPick } = props;
  return (
    <fieldset>
      <legend>{legend}</legend>
      {ways.map((way) => (
        <label key={way}>
          <input
            type="radio"
            name={name}
            required={at === null}
            checked={way === at}
            onChange={() => onPick(way)}
          />
          {says(way)}
        </label>
      ))}
    </fieldset>
  );
}
