import { GENDER, type Gender } from "../../content/gender";
import { TITLES } from "../../content/levels";
import { SETTINGS } from "../../content/settings-words";
import type { Game } from "../../sim/game";
import { playerTitle } from "../../sim/titles";
import { GenderChoice } from "../GenderChoice";
import { Modal } from "../Modal";
import { Keys } from "./Keys";
import { Lessons } from "./Lessons";
import { Looks } from "./Looks";
import { Sound } from "./Sound";
import "./settings.css";

interface CharacterProps {
  game: Game;
  onPick: (gender: Gender) => void;
}

function Character({ game, onPick }: CharacterProps) {
  const title = playerTitle(game);
  const signature = game.player ? TITLES.signed(game.player, title) : title;
  return (
    <section>
      <GenderChoice gender={game.gender} onPick={onPick} />
      <p class="signature" aria-live="polite">
        {GENDER.preview(signature, game.gender)}
      </p>
    </section>
  );
}

interface Props {
  onClose: () => void;
  character?: CharacterProps;
}

export function Settings({ onClose, character }: Props) {
  return (
    <Modal label={SETTINGS.title} class="settings" onClose={onClose}>
      <header>
        <h2>{SETTINGS.title}</h2>
        <button type="button" class="primary" data-first onClick={onClose}>
          {SETTINGS.close}
        </button>
      </header>
      {character && <Character {...character} />}
      <p>{SETTINGS.about}</p>
      <Lessons />
      <Sound />
      <Looks />
      <Keys />
    </Modal>
  );
}
