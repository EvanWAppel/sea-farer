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
| `rock`, `chart` | On new charts, landmark names come first. A contact’s `former` can rename that island while keeping the landmark. Give a new contact a `rock` with absolute x and y to add an island. For custom placement, `chart(world, region, add)` runs after contacts. `add(world, point)` appends an island and returns it for naming. Use one method per island. |
| Older saves | Contact renames and rocks alone leave old charts alone. With both `former` and `chart`, opening a save under the former sea name renames the sea. On the frozen planet it also runs `chart` and credits existing holdings. Preserve island IDs. |
| `first`, `firstOnClaim`, `greeting` | Give a first landing speech or a function of the game returning one. Set `firstOnClaim` to show it when opening Claim too. `greeting(game, island)` can supply a local `opening` and `line`. |
| `problems` | Give each island a problem. Steps start at zero. Set `where`, `days`, `elsewhere` or `instead` for errands, `keepAsking` and `afterClaim` for business after purchase or force. |
| `choices` | Write `says`, optional `after`, `log`, `costs`, story items to `give` or `take`, and `next`. Omit `next` to finish. `remember` overrides the remembered answer index. A spaced slash in speech marks a turn. |
| `conflict`, `all`, `perks` | Reserve the ruler’s island, or set `all` for a host with an ordinary problem. Give each ending a stable `as` key. Key perks by ending, with `name` and `does`. |
| `conflict.invitation`, `where`, `stage` | Log the invitation when the conflict opens. Without `where` it can appear anywhere. After that location check, `stage(game, here, actions)` returns a step, `undefined` for the opening card or `null` to defer. `here` means anchored at the ruler’s island. A conflict answer with `next` calls `onAnswer` without settling. |
| `extra`, `perform` | `extra(game, here)` returns island and card pairs. The anchored island can be undefined. Choices join an existing card for that island or get step −1. An answer’s `perform(game, combat)` takes over after any reply, bypassing normal payment, settlement and `onAnswer`. Combat supplies `fitOut` and `startBattle`. |
| `button` | Set `at` to `"conflict"` or `{ island, step }`, plus `says` and `result` (works, refused, kills). A working button with `as` settles. Without it, use `onAnswer` for the side effect. Set `untilWon` only when specified. Use `onceAfter` for the first press and `hideButton` on steps that suspend the offer. |
| `memories` | Key by contact name. Give `topics`, `bought`, `force`, `grudge`, `amends` (label including cost, costs and lines), recalled `answers` by index, and `greetings` and `second` by ending. |
| `boughtOnlyWhileOpen` | Set this beside `bought` if the speech assumes the problem is still open. Otherwise the contact can say it on a later purchase. |
| Gifts | Buying an island back keeps gifts collected for amends. Use `onTalk` to take them when the player makes amends. |
| Names | Write `[character name]` in `Speech.lines` or an answer's `reply`. The game splits the turns before inserting the name, so a slash in the name stays there. |
| First page | Keep the opening and greeting short. They get their own page if the first turn would take the total past 62 words. |
| `people` | Key by ending. Supply `why` and `letter` speeches with three answers each, then `replies` by letter answer. Speech takes `lines`, optional `scene`, `speaker` and answers with `label` and `reply`. |
| `wares`, `plate` | Key sales by island. Use an existing shop key or give level, coin, name, description (`about`) and a drive ID or an `item` with `gives` (hull, gear or fact and log line). Optional `short` replaces `about` after force. A plate uses wash and ink colours, optional wash opacity and small SVG paths in `motifs`. Omit for the usual chart. |
| `onAnchor`, `onTick`, `valid` | Anchoring creates the sea record before calling `onAnchor(game, island)`. Return an array of events, empty if nothing needs reporting. Seas with this hook also get a record under way so `onTick` can run before the first claim. Keep extra scalar facts under `game.seas[sea].facts` and check them with `valid`. |
| `aboard`, `onTalk` | Return a speech from `aboard(game)` for a visit. On completion `onTalk(game, kind, island, choice, passQueues)` receives `"visit"` for these speeches. |
| `canOffer`, `onClaim`, `onAnswer` | Gate a problem step with `canOffer`. `onClaim` runs after taking an island. `onAnswer(game, answer, actions)`, `stage` and `instead` receive `perksOf`, `loseShip` and `fight` at play time. `home`, `peaceful` and `localTerms` are Arcadia’s exceptions. |
| `onBattle` | Each sea with a record can respond to a battle result through `onBattle(game, how, takeIsland)`. A win with spoils sends `"won"` before looting and `"spoils"` once the last prize is dealt with. Check the sea’s facts to identify its opponent. |

Copy cases from `test/sim/sea-data.test.ts`, `test/sim/reasonable-story.test.ts`,
`test/render/sea-data.test.ts` and `e2e/reasonable-story.spec.ts`. Check every route, deferred
choices, saves mid-speech, 200% text and reduced motion. Leave the save version, replay hash,
planet data, shared screens and Ur-Gamesh’s files alone.
