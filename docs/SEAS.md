# Adding a sea

1. Add `src/content/seas/<sea>.ts`. Export one named constant typed `SeaClaims` from
   `../claiming` (type-only import). Keep the words, names, art settings and numbers here.
2. Add one line to `src/content/seas.ts`, e.g. `export { reasonable } from "./seas/reasonable";`.
   Only sea definitions belong in this registry. Every export is installed.
3. For a special rule, import pure functions from `src/sim/seas/<sea>.ts` into the definition.
   Use function declarations for hooks that import their own sea. Read content inside those
   functions so either module can load first. Avoid reading the registry during module setup.

| Field | What it does |
|---|---|
| `sea`, `former`, `contacts` | Use the chart name as the permanent key. `former` renames a sea or island on new charts. Give each contact an island, name, greeting, portrait path and description. Optional wary and warm lines fall back to the greeting. |
| `first`, `contact` | Give the first landing a speech. Set `first.beforeClaim` to show it on Claim too. Use `contact(game, person)` to change the local speaker or greeting before looking up their memories. A contact's `former` can be a landmark name. The landmark stays on that island. |
| `problems` | Steps start at zero. Set `where`, `days`, `elsewhere` or `instead` for errands, `keepAsking` and `afterClaim` for business after purchase or force. A step's `pickup` goes aboard when reading starts. A `skip` label lets the player leave a performance and restart it later. |
| `choices` | Write `says`, optional `after`, `log`, `costs`, story items to `give` or `take`, and `next`. Omit `next` to finish. `remember` overrides the remembered answer index. A spaced slash in speech marks a turn. |
| `act(game, island)` | Use for a choice independent of the claim. After any reply the game pays `costs` once and returns the action's events. The action handles its own gifts and logs. The problem stays open. |
| `visit(game, name, card)`, `gifts` | At anchor, return the whole card for that island, including any choices to keep from the optional existing card. List items given outside ordinary steps in `gifts` for save validation. |
| `activities(game, tools)` | Return cards by island name, including those available away from shore. Choices join the existing card unless `replace` is set. The local `visit` runs afterwards. Keep one card per island. |
| `conflict`, `all`, `perks` | Reserve the ruler’s island, or set `all` for a host with an ordinary problem. Give each ending a stable `as` key. Key perks by ending, with `name` and `does`. |
| `settleHere`, `challenge` | With `settleHere`, the ship must be anchored at the host and the function must return true. A `challenge` offers a battle in the sea before the choice. Supply `text`, `says`, the ship's `name`, `build` and `drive`, and the `won` and `lost` lines. Victory sets `facts.victory`. |
| `button` | Set `at` to `"conflict"` or `{ island, step }`, plus `says` and `result` (works, refused, kills). Use `reply(game)` for a changing `after` line. A working button with `as` settles. Without it, use `onAnswer` for the side effect. Set `untilWon` only when specified. |
| `memories` | Key by contact name. Give `topics`, `bought`, `force`, `grudge`, `amends` (label including cost, costs and lines), recalled `answers` by index, and `greetings` and `second` by ending. |
| `boughtOnlyWhileOpen` | Set this beside `bought` if the speech assumes the problem is still open. Otherwise the contact can say it on a later purchase. |
| Gifts | Buying an island back keeps gifts collected for amends. Use `onTalk` to take them when the player makes amends. |
| Names | Write `[character name]` in `Speech.lines` or an answer's `reply`. The game splits the turns before inserting the name, so a slash in the name stays there. |
| First page | Keep the opening and greeting short. They get their own page if the first turn would take the total past 62 words. |
| `people` | Key by ending. Supply `why` and `letter` speeches with three answers each, then `replies` by letter answer. Speech takes `lines`, optional `scene`, `speaker` and answers with `label` and `reply`. |
| `wares`, `plate` | Key sales by island. Drive offers take drive ID, level, coin, name and description (`about`). A plate uses wash and ink colours and small SVG paths in `motifs`. Omit for the usual chart. |
| `encounter(game)` | Return a speech aboard when the encounter is due. Handle its answer in `onTalk` with kind `"encounter"`. |
| `onTick(game, tools)` | Runs once per call to `passClaims` once the sea has a record, even when the player sails away. To run in local water before that, set `beforeLanding` to `"unrecorded"` for effects such as raids, or `"remember"` to create a record first. Neither counts as the first landing. The tools are `atCoast`, `crossingAt` and `newShip`. |
| Hooks | `canOffer` gates a step. `onClaim`, `onTalk` and `onAnswer` run in the sim. Keep extra scalar facts under `game.seas[sea].facts` and check them with `valid`. `home`, `peaceful` and `localTerms` are Arcadia’s exceptions. |

Copy cases from `test/sim/sea-data.test.ts`, `test/sim/reasonable-story.test.ts`,
`test/render/sea-data.test.ts` and `e2e/reasonable-story.spec.ts`. Check every route, deferred
choices, saves mid-speech, 200% text and reduced motion. Leave the save version, replay hash,
planet data, shared screens and Ur-Gamesh’s files alone.
