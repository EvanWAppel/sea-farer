import { faceForSpeaker } from "../app/contact";
import { CLAIM_WORDS } from "../content/claiming";
import { DEEP } from "../content/deep";
import { CLAIMING } from "../content/empire-words";
import { BARS } from "../content/fleet-words";
import { WELCOME } from "../content/reception";
import { REFUSED } from "../content/text";
import { PEOPLE_WORDS } from "../content/ur-people";
import { amendsLabel, visitTalk } from "../sim/sea-talk";
import type { Command, Game } from "../sim/state";
import { conversation, mooredSkiff, optionsHere } from "../sim/ur-people";
import { atCoast } from "../sim/world";
import { Choice } from "./Choice";
import { narration } from "./inherent-vice";
import { Modal } from "./Modal";
import { ignoreRepeats } from "./settle";
import { Exchange, PictureReply, Turn, usePreviousLine } from "./Welcome";

interface Props {
  game: Game;
  order: (command: Command) => void;
}
export function Offers({ game, order }: Props) {
  const skiff = mooredSkiff(game);
  return (
    <>
      {skiff && !skiff.can && (
        <Choice
          name={PEOPLE_WORDS.skiff}
          says={BARS["sell-ship"]["not-now"]}
          can={false}
          onChoose={() => {}}
        />
      )}
      {optionsHere(game).map((scene) => (
        <button key={scene} type="button" onClick={() => order({ type: "conversation", scene })}>
          {scene === "visit" || scene === "inspect"
            ? visitTalk(game)?.speech.label
            : scene === "amends"
              ? amendsLabel(game)
              : PEOPLE_WORDS[scene]}
          {scene === "skiff" && <small>{skiff?.called}</small>}
        </button>
      ))}
    </>
  );
}

export function Conversation({ game, order }: Props) {
  const cursor = game.memory.active;
  const page = conversation(game);
  const previous = usePreviousLine(page?.text);
  if (!cursor || !page) throw Error("missing conversation");
  const face = faceForSpeaker(game, page.speaker);
  const next = (choice?: number) => {
    order({ type: "conversation", scene: "next", ...(choice === undefined ? {} : { choice }) });
  };
  if (page.picture && !page.text)
    return <PictureReply label={page.speaker} picture={page.picture} go={() => next()} />;
  return (
    <Modal
      key={`${cursor.scene}-${cursor.turn}-${cursor.choice}`}
      class="claim with-contact"
      label={page.speaker}
      locked
      onClose={() => {}}
      describedBy="turn"
    >
      <section class="way ask" onKeyDownCapture={ignoreRepeats}>
        <Exchange
          game={game}
          island={game.world.islands.find((i) => atCoast(i, game.ship))?.id}
          picture={page.picture}
          person={page.face ? { ...page.face, name: page.speaker } : face?.person}
          mood={face?.mood ?? null}
          label={page.speaker}
        >
          <header class="speaker">
            <h2>{page.speaker}</h2>
            {face?.mood && <small>{WELCOME[face.mood]}</small>}
          </header>
          <Turn previous={previous} speaker={page.speaker}>
            <div id="turn" aria-live="polite" aria-atomic="true">
              {page.scene && (
                <p>
                  <em>{narration(page.scene)}</em>
                </p>
              )}
              <p>{narration(page.text)}</p>
            </div>
          </Turn>
          <div class="responses">
            {page.answers.length ? (
              page.answers.map(({ label, bar }, i) => (
                <Choice
                  key={label}
                  answer={i}
                  first={i === 0}
                  name={label}
                  says={bar ? REFUSED[bar] : ""}
                  can={!bar}
                  onChoose={() => next(i)}
                />
              ))
            ) : (
              <button type="button" data-first class="primary" onClick={() => next()}>
                {CLAIM_WORDS.continue}
              </button>
            )}
            {(cursor.scene === "launch" || (cursor.scene === "passage" && !game.deep.lost)) && (
              <button type="button" onClick={() => order({ type: "conversation", scene: "close" })}>
                {DEEP.skip}
              </button>
            )}
            {page.answers.some((a) => a.bar === "crew-full") && (
              <button type="button" onClick={() => order({ type: "conversation", scene: "close" })}>
                {CLAIMING.leave}
              </button>
            )}
          </div>
        </Exchange>
      </section>
    </Modal>
  );
}
