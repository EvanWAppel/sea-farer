import { PLACE } from "../../content/place-words";

interface Props {
  question: string;
  yes: string;
  onYes: () => void;
  onNo: () => void;
}

/** A question about something there is no undoing. The keyboard starts on the safe answer. */
export function Ask({ question, yes, onYes, onNo }: Props) {
  return (
    <fieldset class="ask">
      <legend>{question}</legend>
      <button type="button" class="primary" data-first onClick={onNo}>
        {PLACE.keep}
      </button>
      <button type="button" onClick={onYes}>
        {yes}
      </button>
    </fieldset>
  );
}
