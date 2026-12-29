/**
 * The crew swears by design (D-066), and the trailer is for strangers. Every scene is watched for these
 * while it is recorded, on the page and on the chart, and fails if any of them is to be seen.
 */
export const CRUDE =
  /fuck|shit|shat|piss|(?<!s)crap|fart|damn|bastard|bitch|bollock|arse|\bballs\b|\btits?\b|\bass(es)?\b|-ass(ed)?\b|asshole|\bhell\b|christ/i;

/** Something crude that was to be seen, and when, by the clock. */
interface Seen {
  at: number;
  text: string;
}

declare global {
  interface Window {
    trailerSaw?: Seen[];
  }
}

/** Run in the page, before anything of its own: notes whatever matches, ten times a second. */
export function watchWords(source: string): void {
  const crude = new RegExp(source, "i");
  const saw: Seen[] = [];
  window.trailerSaw = saw;
  const note = (text: string) => {
    if (crude.test(text)) saw.push({ at: Date.now(), text: text.trim() });
  };

  /** Whether any of this is on the screen, and not scrolled out of the box that it is in. */
  const isInSight = (node: Node): boolean => {
    const parent = node.parentElement;
    if (!parent?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const range = document.createRange();
    range.selectNodeContents(node);
    let { left, top, right, bottom } = range.getBoundingClientRect();
    [left, top] = [Math.max(0, left), Math.max(0, top)];
    [right, bottom] = [Math.min(innerWidth, right), Math.min(innerHeight, bottom)];
    for (let el: Element | null = parent; el; el = el.parentElement) {
      if (getComputedStyle(el).overflow === "visible") continue;
      const box = el.getBoundingClientRect();
      [left, top] = [Math.max(left, box.left), Math.max(top, box.top)];
      [right, bottom] = [Math.min(right, box.right), Math.min(bottom, box.bottom)];
    }
    // What is kept for a screen reader alone is a pixel wide.
    return right - left > 2 && bottom - top > 2;
  };

  setInterval(() => {
    if (!document.body) return;
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = words.nextNode(); node; node = words.nextNode())
      if (crude.test(node.nodeValue ?? "") && isInSight(node)) note(node.nodeValue ?? "");
  }, 100);

  // And what is written on the chart itself, or on a picture kept to be put there.
  for (const Kind of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) {
    const { fillText } = Kind.prototype;
    Kind.prototype.fillText = function (this: CanvasRenderingContext2D, text, ...where) {
      const { x, y } = this.getTransform().transformPoint({ x: where[0], y: where[1] });
      const { width, height } = this.canvas;
      if (x > -100 && y > 0 && x < width && y < height) note(text);
      fillText.call(this, text, ...where);
    } as typeof fillText;
  }
}
