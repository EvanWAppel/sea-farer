import { CONTACTS } from "./contacts";
import { GREEN } from "./seas/greenwood";
import { UR_CONTACTS } from "./ur-gamesh";

/** The top row of each sheet is wary. The bottom row is warm. */
export type Welcome = "wary" | "neutral" | "warm";
type Greetings = Record<Welcome, string> & { sheet: number; column: number; columns?: number };
export const GREETINGS: Record<string, Greetings> = {
  ...Object.fromEntries(
    UR_CONTACTS.map(({ name, wary, greeting, warm }, i) => [
      name,
      { wary, neutral: greeting, warm, sheet: 3 + Math.floor(i / 3), column: i % 3, columns: 3 },
    ]),
  ),
  Herschel: {
    sheet: 1,
    column: 0,
    wary: "Wipe your boots on the way in. We’ve got quite enough of your muck here already.",
    neutral: "Mind that bucket. We’re using it to hold the roof up.",
    warm: "I’ve saved you a seat by the stove. It’s out, obviously.",
  },
  Beth: {
    sheet: 1,
    column: 1,
    wary: "We counted the logs before you got here. We’ll count them again when you leave.",
    neutral: "If you see any logs on the way out, they’re ours.",
    warm: "I kept the straightest timber for you. Don’t make a fuss about it.",
  },
  "The Docent": {
    sheet: 1,
    column: 2,
    wary: "Your last visit warranted a second page in the register.",
    neutral: "Would you sign here? It’s the only way we remember anybody.",
    warm: "I knew it was you. For once I didn’t have to look it up.",
  },
  Demeter: {
    sheet: 1,
    column: 3,
    wary: "I’ve asked the harbourmaster to count the piers when you leave.",
    neutral: "Do admire the harbour. You can see all the way to the inferior one.",
    warm: "I’ve put your ship on the cover of our prospectus. It makes the port look busy.",
  },
  George: {
    sheet: 2,
    column: 0,
    wary: "You haven’t got one of those damned machines under that tarpaulin, have you?",
    neutral: "Give me a minute. I’ve got half a sleeve to finish.",
    warm: "I made you a shirt. I guessed at the shoulders and allowed a bit for the empire.",
  },
  Lewis: {
    sheet: 2,
    column: 1,
    wary: "I heard a noise in the trunk this morning. Sounded a lot like your name.",
    neutral: "Same tree. Same number of planks. I’ve stopped counting the rings.",
    warm: "I made you a chair. If it starts sprouting, bring it back.",
  },
  Lisa: {
    sheet: 2,
    column: 2,
    wary: "I’m keeping an eye on you. And a hand on the good necklace.",
    neutral: "The beans did well this year. Would you like some gold with them?",
    warm: "Hold out your hand. I made this one light enough to swim in.",
  },
  Clara: {
    sheet: 2,
    column: 3,
    wary: "Oh dear. I think you’d better let me do the talking today.",
    neutral: "There you are. How’s the conquering coming along?",
    warm: "Oh, good, you’re home! I put your empire out of the rain.",
  },
};
export const WELCOME = { wary: "Wary", neutral: "Neutral", warm: "Warm" } as const;
export function greetingFor(name: string, mood: Welcome) {
  const lines = GREETINGS[name];
  if (!lines) {
    // These display names have their own line on the contact and no expression sheet.
    if ([GREEN.mulch, GREEN.skelly, GREEN.bear, GREEN.trousers].includes(name))
      return { line: "", tile: null };
    const person = CONTACTS.find((c) => c.name === name);
    if (!person) throw Error(`Missing greetings for ${name}`);
    return {
      line: mood === "neutral" ? person.greeting : (person[mood] ?? person.greeting),
      tile: null,
    };
  }
  return {
    line: lines[mood],
    tile:
      mood === "neutral"
        ? null
        : {
            portrait: `contacts/expressions-${lines.sheet}.jpg`,
            column: lines.column,
            columns: lines.columns ?? 4,
            row: mood === "warm" ? 1 : 0,
          },
  };
}
