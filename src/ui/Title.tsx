import { useMemo, useState } from "preact/hooks";
import { hasSave, loadSave } from "../app/storage";
import { HELP } from "../content/lessons";
import { SETTINGS } from "../content/settings-words";
import { SEED_WORDS, TITLE } from "../content/text";
import { SEED_LENGTH } from "../content/tuning";
import { type Game, newGame } from "../sim/game";
import { parseSave, SaveError } from "../sim/save";
import { Help } from "./lessons/Help";
import { Settings } from "./settings/Settings";

function anySeed(): string {
  const pick = (words: readonly string[]) => words[Math.floor(Math.random() * words.length)];
  return `${pick(SEED_WORDS.first)} ${pick(SEED_WORDS.last)}`;
}

/** Clicks this soon after the question appears were aimed at whatever was there before. */
const TOO_SOON_MS = 500;

export function Title({ onPlay }: { onPlay: (game: Game) => void }) {
  const [seed, setSeed] = useState(useMemo(anySeed, []));
  const [storage] = useState(() => {
    try {
      return hasSave() ? "saved" : "empty";
    } catch (error) {
      console.warn("storage is blocked", error);
      return "blocked";
    }
  });
  const saved = storage === "saved";
  const [problem, setProblem] = useState<string | null>(
    storage === "blocked" ? TITLE.noStorage : null,
  );
  /** A game waiting for permission to replace the saved one. */
  const [waiting, setWaiting] = useState<{ game: Game; since: number } | null>(null);

  const [setting, set] = useState(false);
  const [helping, help] = useState(false);

  const begin = (game: Game) => {
    if (saved) setWaiting({ game, since: performance.now() });
    else onPlay(game);
  };

  /** Show a save's own explanation; let anything unexpected surface as the bug it is. */
  const attempt = (open: () => void) => {
    try {
      setProblem(null);
      open();
    } catch (error) {
      if (!(error instanceof SaveError)) throw error;
      console.warn(error);
      setProblem(error.message);
    }
  };

  const resume = () => {
    const game = loadSave();
    if (game) onPlay(game);
  };

  return (
    <main class="title">
      <h1>{TITLE.name}</h1>
      <p class="tagline">{TITLE.tagline}</p>
      {waiting ? (
        <fieldset>
          <legend>{TITLE.replace}</legend>
          <button
            type="button"
            class="primary"
            ref={(el) => el?.focus()}
            onClick={() => setWaiting(null)}
          >
            {TITLE.replaceNo}
          </button>
          <button
            type="button"
            onClick={() => {
              if (performance.now() - waiting.since > TOO_SOON_MS) onPlay(waiting.game);
            }}
          >
            {TITLE.replaceYes}
          </button>
        </fieldset>
      ) : (
        <>
          {saved && (
            <button type="button" class="primary" onClick={() => attempt(resume)}>
              {TITLE.resume}
            </button>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              begin(newGame(seed.trim() || anySeed()));
            }}
          >
            <label>
              {TITLE.seed}
              <input
                type="text"
                value={seed}
                maxLength={SEED_LENGTH}
                onInput={(e) => setSeed(e.currentTarget.value)}
              />
            </label>
            <small>{TITLE.seedHint}</small>
            <button type="submit" class={saved ? "" : "primary"}>
              {TITLE.start}
            </button>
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
                attempt(() => begin(parseSave(text)));
              }}
            />
          </label>
          <button type="button" onClick={() => set(true)}>
            {SETTINGS.title}
          </button>
          <button type="button" onClick={() => help(true)}>
            {HELP.title}
          </button>
        </>
      )}
      {helping && <Help taught={null} onClose={() => help(false)} />}
      {setting && <Settings onClose={() => set(false)} />}
      {problem && <p role="alert">{problem}</p>}
    </main>
  );
}
