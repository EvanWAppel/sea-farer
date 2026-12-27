import type { Fate } from "../../app/company";
import { TOGETHER } from "../../content/company-words";

/** What became of each captain and each enemy, for a fight with more than two ships in it. */
export function Fates({ fates }: { fates: readonly Fate[] }) {
  if (fates.length === 0) return null;
  return (
    <ul class="fates" aria-label={TOGETHER.fates} data-testid="fates">
      {fates.map(({ side, text }) => (
        <li key={text} data-side={side}>
          {text}
        </li>
      ))}
    </ul>
  );
}
