import { narrated } from "../content/seas/inherent-vice-words";

export function narration(text: string) {
  const line = narrated.find((s) => text.includes(s));
  if (!line) return text;
  const [before, after] = text.split(line);
  return [before, <em key="narration">{line}</em>, after];
}
