import type { SeaClaims } from "../claiming";
import { FORMER_SEA, UR_CONTACTS } from "../ur-gamesh";
import { BOUGHT, FORCE, GRUDGE, LETTER, MEMORIES, REPLIES, SECOND, WHY } from "../ur-people";
import { LANDING, SEA_PERKS, STORY } from "../ur-story";

export const urGamesh: SeaClaims = {
  ...STORY,
  former: FORMER_SEA,
  contacts: UR_CONTACTS,
  plate: "clay",
  colours: { plate: "#184986", words: "#ffebbe" },
  button: { at: "altar", says: LANDING.altar.choices[0].says, result: "works" },
  perks: SEA_PERKS,
  wares: { Qarit: ["tar", "sloop"], Erubat: ["steam"] },
  memories: Object.fromEntries(
    UR_CONTACTS.map(({ name }) => [
      name,
      {
        force: FORCE[name],
        bought: BOUGHT[name],
        boughtOnlyWhileOpen: ["Hadda", "Temmet", "Sister Belet"].includes(name),
        grudge: GRUDGE[name],
        answers: MEMORIES[name],
        second: Object.fromEntries(
          Object.entries(SECOND[name] ?? {}).map(([key, text]) => [key, { lines: [text] }]),
        ),
      },
    ]),
  ),
  people: Object.fromEntries(
    (["kept", "burned"] as const).map((end) => [
      end,
      {
        why: WHY[end],
        letter: {
          scene: LETTER.scene,
          lines: LETTER.lines,
          answers: LETTER[end].map((label) => ({ label, reply: [] })),
        },
        replies: REPLIES[end],
      },
    ]),
  ),
};
