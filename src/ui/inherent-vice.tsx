import { narrated } from "../content/seas/inherent-vice-words";

/** Writers mark a stressed word with a star on each side. */
export function stressed(text: string) {
  const parts = text.split(/\*([^*\n]+)\*/);
  return parts.length < 2 ? text : parts.map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));
}

function words(text: string) {
  const line = narrated.find((s) => text.includes(s));
  if (!line) return stressed(text);
  const [before = "", after = ""] = text.split(line);
  return [stressed(before), <em key="narration">{line}</em>, stressed(after)];
}

export function narration(text: string) {
  if (!text.includes("\t") && !text.includes("\n")) return words(text);
  return text.split("\n").map((line, i) => {
    const tab = line.indexOf("\t");
    return (
      <span class="story-line" key={i}>
        {tab > 0 && <strong>{line.slice(0, tab)}</strong>}
        {tab > 0 && " "}
        {words(line.slice(tab + 1))}
      </span>
    );
  });
}
