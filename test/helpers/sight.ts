/** How colours look to people with different eyes, for checking that nobody has to go by colour alone. */

type RGB = [number, number, number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export function linear(hex: string): RGB {
  const at = (i: number) => toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`${hex} isn't a colour like #2b3a42`);
  return [at(1), at(3), at(5)];
}

const luminance = ([r, g, b]: RGB) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Contrast by WCAG 2: from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(linear(a)), luminance(linear(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** One colour drawn over another, this strongly, as the browser does it. */
export function over(top: string, under: string, strength: number): string {
  const byte = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
  const mixed = [1, 3, 5].map((i) =>
    Math.round(byte(top, i) * strength + byte(under, i) * (1 - strength)),
  );
  return `#${mixed.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

/** Machado, Oliveira and Fernandes (2009), with no use of the one kind of cone at all. In linear light. */
export const EYES = {
  usual: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protanopia: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
  ],
} as const;
export type Eyes = keyof typeof EYES;

function seenBy(eyes: Eyes, [r, g, b]: RGB): RGB {
  const m = EYES[eyes];
  const row = (i: number) =>
    Math.min(
      1,
      Math.max(0, (m[i] as number) * r + (m[i + 1] as number) * g + (m[i + 2] as number) * b),
    );
  return [row(0), row(3), row(6)];
}

/** Ottosson's OKLab, where equal steps look about equal. */
function lab([r, g, b]: RGB): RGB {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** How far apart two colours look to these eyes, in hundredths: 2 can just be told apart side by side. */
export function apart(eyes: Eyes, a: string, b: string): number {
  const [x, y] = [lab(seenBy(eyes, linear(a))), lab(seenBy(eyes, linear(b)))];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
