import { SETTINGS } from "../../content/settings-words";
import { Modal } from "../Modal";
import { Keys } from "./Keys";
import { Lessons } from "./Lessons";
import { Looks } from "./Looks";
import { Sound } from "./Sound";
import "./settings.css";

/** Everything the player can decide about the page. Each section sees to itself. */
export function Settings({ onClose }: { onClose: () => void }) {
  return (
    <Modal label={SETTINGS.title} class="settings" onClose={onClose}>
      <header>
        <h2>{SETTINGS.title}</h2>
        <button type="button" class="primary" data-first onClick={onClose}>
          {SETTINGS.close}
        </button>
      </header>
      <p>{SETTINGS.about}</p>
      <Lessons />
      <Sound />
      <Looks />
      <Keys />
    </Modal>
  );
}
