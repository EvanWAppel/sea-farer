# Adding a sea

1. Add `src/content/seas/<sea>.ts`. Export one named constant typed `SeaClaims` from
   `../claiming` (type-only import). Keep the words, names, art settings and numbers here.
2. Add one line to `src/content/seas.ts`, e.g. `export { reasonable } from "./seas/reasonable";`.
   Only sea definitions belong in this registry. Every export is installed.
3. For a special rule, import pure functions from `src/sim/seas/<sea>.ts` into the definition.
   Read content inside those functions. Avoid reading the registry during module setup.

| Field | What it does |
|---|---|
| `sea`, `former`, `contacts` | Use the chart name as the permanent key. `former` renames a sea or island on new charts. Give each contact an island, name, greeting, portrait path and description. Optional wary and warm lines fall back to the greeting. |
| `first`, `problems` | Optional first landing speech, then one problem per island. Steps start at zero. Set `where`, `days`, `elsewhere` or `instead` for errands, `keepAsking` and `afterClaim` for business after purchase or force. |
| `choices` | Write `says`, optional `after`, `log`, `costs`, story items to `give` or `take`, and `next`. Omit `next` to finish. `remember` overrides the remembered answer index. A spaced slash in speech marks a turn. |
| `conflict`, `all`, `perks` | Reserve the ruler’s island, or set `all` for a host with an ordinary problem. Give each ending a stable `as` key. Key perks by ending, with `name` and `does`. |
| `button` | Set `at` to `"conflict"` or `{ island, step }`, plus `says` and `result` (works, refused, kills). A working button with `as` settles. Without it, use `onAnswer` for the side effect. Set `untilWon` only when specified. |
| `memories` | Key by contact name. Give `topics`, `bought`, `force`, `grudge`, `amends` (label including cost, costs and lines), recalled `answers` by index, and `greetings` and `second` by ending. |
| `boughtOnlyWhileOpen` | Set this beside `bought` if the speech assumes the problem is still open. Otherwise the contact can say it on a later purchase. |
| Gifts | Buying an island back keeps gifts collected for amends. Use `onTalk` to take them when the player makes amends. |
| Names | Write `[character name]` in `Speech.lines` or an answer's `reply`. The game splits the turns before inserting the name, so a slash in the name stays there. |
| First page | Keep the opening and greeting short. They get their own page if the first turn would take the total past 62 words. |
| `people` | Key by ending. Supply `why` and `letter` speeches with three answers each, then `replies` by letter answer. Speech takes `lines`, optional `scene`, `speaker` and answers with `label` and `reply`. |
| `wares`, `plate` | Key sales by island. Drive offers take drive ID, level, coin, name and description (`about`). A plate uses wash and ink colours and small SVG paths in `motifs`. Omit for the usual chart. |
| Hooks | `canOffer` gates a step. `onClaim`, `onTalk`, `onAnswer` and `onTick` run in the sim. Keep extra scalar facts under `game.seas[sea].facts` and check them with `valid`. `home`, `peaceful` and `localTerms` are Arcadia’s exceptions. |

Copy cases from `test/sim/sea-data.test.ts`, `test/sim/reasonable-story.test.ts`,
`test/render/sea-data.test.ts` and `e2e/reasonable-story.spec.ts`. Check every route, deferred
choices, saves mid-speech, 200% text and reduced motion. Leave the save version, replay hash,
planet data, shared screens and Ur-Gamesh’s files alone.
