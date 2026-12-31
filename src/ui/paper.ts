import { SINGE } from "../content/paper";
import { edge, foxing, mottle, type Picture, ring, svgOf, tide } from "../render/paper";
import { scatter } from "../render/scatter";
import "./paper.css";

/** A picture as something the styles can use. */
const address = (picture: Picture) =>
  `url("${URL.createObjectURL(new Blob([svgOf(picture)], { type: "image/svg+xml" }))}")`;

/** Everything there is to lay on a sheet. */
const MARKS = [ring, () => tide(0), foxing, () => tide(1)];

/** Draw every texture there is, once, and leave them where `paper.css` looks for them. */
export function paintPaper(): void {
  const from = performance.now();
  const { style } = document.documentElement;
  for (const [size, kinds] of Object.entries(SINGE.kinds))
    for (let kind = 0; kind < kinds; kind++)
      style.setProperty(`--${size}-${kind}`, address(edge(kind, size === "card")));
  for (const [i, mark] of MARKS.entries()) style.setProperty(`--mark-${i}`, address(mark()));
  style.setProperty("--mottle", address(mottle()));
  style.setProperty("--slice", String(SINGE.band));
  console.debug(`paper drawn in ${(performance.now() - from).toFixed(1)} ms`);
}

/**
 * The sheet a card is on: which edge, and which stains in which corners. It goes by the card's name
 * and nothing else, so a card always has the same one, and two side by side seldom do.
 */
export function paper(name: string): Record<string, string> {
  let sum = 7;
  for (const c of name) sum = (Math.imul(sum, 31) + (c.codePointAt(0) as number)) | 0;
  const roll = (salt: number) => scatter(sum, 0, salt);
  const mark = Math.floor(roll(2) * MARKS.length);
  // Opposite corners, and not both the same mark.
  const other = (mark + 1 + Math.floor(roll(3) * (MARKS.length - 1))) % MARKS.length;
  const [right, low] = [roll(4) < 0.5, roll(5) < 0.5];
  const corner = (isRight: boolean, isLow: boolean, salt: number) => {
    const off = (n: number) => `calc(var(--mark-size) * ${(-0.2 - 0.35 * roll(n)).toFixed(2)})`;
    return `${isRight ? "right" : "left"} ${off(salt)} ${isLow ? "bottom" : "top"} ${off(salt + 1)}`;
  };
  return {
    "--card": `var(--card-${Math.floor(roll(1) * SINGE.kinds.card)})`,
    "--page": `var(--page-${Math.floor(roll(1) * SINGE.kinds.page)})`,
    "--mark": `var(--mark-${mark})`,
    "--mark-at": corner(right, low, 6),
    "--other": `var(--mark-${other})`,
    "--other-at": corner(!right, !low, 8),
  };
}
