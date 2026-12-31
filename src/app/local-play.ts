import { BUILDS } from "../content/version";
import { previousGames } from "./slots";

const dev = "http://localhost:5173";
const library = "http://localhost:4173";
const game = `${library}/dev.html`;
const ready = "sea-farer:ready";
const original = "original";
const join = "join";
const timeout = 5000;

/** No game goes to a server. A hidden page under the shared origin accepts only the old dev slots. */
function receive() {
  window.addEventListener("message", async function read(event) {
    if (
      event.origin !== dev ||
      event.source !== window.parent ||
      event.data?.type !== "sea-farer:slots"
    )
      return;
    window.removeEventListener("message", read);
    const pending = event.data.games.length
      ? (await import("./library")).mergeGames(localStorage, event.data.games)
      : [];
    window.parent.postMessage({ type: "sea-farer:merged", pending }, dev);
  });
  window.parent.postMessage(ready, dev);
}

function connect(root: HTMLElement) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.src = `${game}?join`;
  const link = (href: string, text: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = text;
    root.append(a, document.createElement("br"));
  };
  const exit = (problem?: string) => {
    clearTimeout(timer);
    window.removeEventListener("message", read);
    frame.remove();
    const shared = game + location.search + location.hash;
    if (!problem) {
      location.replace(shared);
      return;
    }
    root.textContent = problem;
    root.append(document.createElement("br"));
    link(`${dev}/?original`, BUILDS.originals);
    link(shared, BUILDS.shared);
  };
  function read(event: MessageEvent) {
    if (event.origin !== library || event.source !== frame.contentWindow) return;
    if (event.data === ready) {
      frame.contentWindow?.postMessage(
        { type: "sea-farer:slots", games: previousGames(localStorage) },
        library,
      );
    } else if (event.data?.type === "sea-farer:merged") {
      const pending = event.data.pending;
      exit(pending.length ? BUILDS.pending(pending.join(", ")) : undefined);
    }
  }
  root.textContent = BUILDS.waiting;
  const timer = setTimeout(() => exit(BUILDS.unavailable), timeout);
  window.addEventListener("message", read);
  root.append(frame);
}

/** Normal dev visits pass through the old origin once to recover existing games. */
export function openingLibrary(root: HTMLElement) {
  const params = new URLSearchParams(location.search);
  if (location.origin === library && params.has(join) && window.parent !== window) {
    receive();
    return true;
  }
  if (location.origin !== dev || params.has(original)) return false;
  connect(root);
  return true;
}
