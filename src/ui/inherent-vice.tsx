import { narrated } from "../content/seas/inherent-vice-words";

function words(text: string) {
  const line = narrated.find((s) => text.includes(s));
  if (!line) return text;
  const [before, after] = text.split(line);
  return [before, <em key="narration">{line}</em>, after];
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
