import { useMemo, useState } from "preact/hooks";
import { hasSave, loadSave } from "../app/storage";
import { SEED_WORDS, TITLE } from "../content/text";
import { type Game, newGame } from "../sim/game";
import { parseSave, SaveError } from "../sim/save";

function anySeed(): string {
  const pick = (words: readonly string[]) => words[Math.floor(Math.random() * words.length)];
  return `${pick(SEED_WORDS.first)} ${pick(SEED_WORDS.last)}`;
}

export function Title({ onPlay }: { onPlay: (game: Game) => void }) {
  const [seed, setSeed] = useState(useMemo(anySeed, []));
  const [replacing, setReplacing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const saved = hasSave();

  /** Show a save's own explanation; let anything unexpected surface as the bug it is. */
  const attempt = (open: () => Game | null) => {
    try {
      const game = open();
      if (game) onPlay(game);
    } catch (error) {
      if (!(error instanceof SaveError)) throw error;
      console.warn(error);
      setProblem(error.message);
    }
  };

  const start = () => onPlay(newGame(seed.trim() || anySeed()));

  return (
    <main class="title">
      <h1>{TITLE.name}</h1>
      <p class="tagline">{TITLE.tagline}</p>
      {saved && (
        <button type="button" class="primary" onClick={() => attempt(loadSave)}>
          {TITLE.resume}
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (saved && !replacing) setReplacing(true);
          else start();
        }}
      >
        <label>
          {TITLE.seed}
          <input
            type="text"
            value={seed}
            maxLength={40}
            onInput={(e) => setSeed(e.currentTarget.value)}
          />
        </label>
        <small>{TITLE.seedHint}</small>
        {replacing ? (
          <fieldset>
            <legend>{TITLE.replace}</legend>
            <button type="submit">{TITLE.replaceYes}</button>
            <button type="button" onClick={() => setReplacing(false)}>
              {TITLE.replaceNo}
            </button>
          </fieldset>
        ) : (
          <button type="submit" class={saved ? "" : "primary"}>
            {TITLE.start}
          </button>
        )}
      </form>
      <label class="file">
        {TITLE.open}
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            if (!file) return;
            const text = await file.text();
            attempt(() => parseSave(text));
          }}
        />
      </label>
      {problem && <p role="alert">{problem}</p>}
    </main>
  );
}
