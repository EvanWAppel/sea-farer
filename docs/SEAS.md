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
| `rock`, `chart` | On new charts, landmark names come first. A contact’s `former` can rename that island while keeping the landmark. Give a new contact a `rock` with absolute x and y to add an island. For custom placement, `chart(world, region, add)` runs after contacts. `add(world, point)` appends an island and returns it for naming. Use one method per island. |
| Older saves | Contact renames and rocks alone leave old charts alone. With both `former` and `chart`, opening a save under the former sea name renames the sea. On the frozen planet it also runs `chart` and credits existing holdings. Preserve island IDs. |
| `first`, `firstOnClaim`, `contact`, `greeting` | Give a first landing speech or a function of the game returning one. Set `firstOnClaim` to `"ashore"` to show it on Claim if the speech is next, or `"port"` to include a harbour scene due before it. Use `contact(game, person)` to change the speaker or greeting before looking up their memories. `greeting(game, island)` can supply a local `opening` and `line`. |
| `problems` | Steps start at zero. Set `where`, `days`, `elsewhere` or `instead` for errands, `keepAsking` and `afterClaim` for business after purchase or force. A step's `pickup` goes aboard when reading starts. A `skip` label lets the player leave a performance and restart it later. |
| `choices` | Write `says`, optional `after`, `log`, `costs`, story items to `give` or `take`, and `next`. Omit `next` to finish. `remember` overrides the remembered answer index. A spaced slash in speech marks a turn. Set `who` for a different speaker or `unseen` for words alone. Set `morning` on a problem answer to advance the queues to dawn. |
| `act(game, island, combat)` | Use for an optional action or intermediate answer. Combat supplies `fitOut` and `startBattle`. After any reply the game pays `costs` once and returns the action's events. The action handles its own gifts and logs. It bypasses settlement and `onAnswer`. |
| `visit(game, name, card)`, `gifts` | At anchor, return the whole card for that island, including any choices to keep from the optional existing card. List items given outside ordinary steps in `gifts` for save validation. |
| `activities(game, tools, here)` | Return cards by local island name or island ID, including those available away from shore. `here` is the anchored island or `undefined`. Choices join the existing card unless `replace` is set. A new card gets step −1. Set its `deferAfterClaim` to close Claim when a problem gives way to that card. The local `visit` runs afterwards. Keep one card per island. |
| `conflict`, `all`, `perks` | Reserve the ruler’s island, or set `all` for a host with an ordinary problem. Give each ending a stable `as` key. Key perks by ending, with `name` and `does`. |
| `conflict.invitation`, `where`, `stage` | Log the invitation when the conflict opens. Without `where` it can appear anywhere. After that location check, `stage(game, here, actions)` returns a step, `undefined` for the opening card or `null` to defer. `here` means anchored at the ruler’s island. A conflict answer with `next` calls `onAnswer` without settling. |
| `challenge` | A `challenge` offers a battle in the sea before the staged choice. Supply `text`, `says`, the ship's `name`, `build` and `drive`, and the `won` and `lost` lines. Victory sets `facts.victory`. |
| `button` | Set `at` to `"conflict"` or `{ island, step }`, plus `says` and `result` (works, refused, kills). Use `reply(game)` for a changing `after` line. Return `undefined` to keep the default. For a first press only, check the sea record’s `pressed` flag. Set `hideButton` on steps that suspend the offer. A working button with `as` settles. Without it, use `onAnswer` for the side effect. Set `untilWon` only when specified. |
| `memories` | Key by contact name. Give `topics`, `bought`, `force`, `grudge`, `amends` (label including cost, costs and lines), recalled `answers` by index, and `greetings` and `second` by ending. |
| `boughtOnlyWhileOpen` | Set this beside `bought` if the speech assumes the problem is still open. Otherwise the contact can say it on a later purchase. |
| Gifts | Buying an island back keeps gifts collected for amends. Use `onTalk` to take them when the player makes amends. |
| Names | Write `[character name]` in `Speech.lines` or an answer's `reply`. The game splits the turns before inserting the name, so a slash in the name stays there. |
| First page | Keep the opening and greeting short. They get their own page if the first turn would take the total past 62 words. |
| `people` | Key by ending. Supply `why` and `letter` speeches with three answers each, then `replies` by letter answer. Speech takes `lines`, optional `scene`, `speaker` and answers with `label` and `reply`. |
| `wares`, `plate` | Key sales by island. Use an existing shop key or give level, coin, name, description (`about`) and a drive ID or an `item` with `gives` (hull, gear or fact and log line). Optional `short` replaces `about` after force. The shop adds the level above level one. A drive with `fittedFirst` reports an existing fit before checking level. A plate uses wash and ink colours, optional wash opacity and small SVG paths in `motifs`. Omit for the usual chart. |
| `onAnchor`, `valid` | Anchoring creates the sea record before calling `onAnchor(game, island)`. Return an array of events, empty if nothing needs reporting. Keep extra scalar facts under `game.seas[sea].facts` and check them with `valid`. |
| `onTick(game, tools)` | Runs once per call to `passClaims` once the sea has a record, even when the player sails away. To run in local water before that, set `beforeLanding` to `"unrecorded"` for effects such as raids, or `"remember"` to create a record first. Neither counts as the first landing. The tools are `atCoast`, `crossingAt` and `newShip`. |
| `aboard`, `onTalk` | Return a speech from `aboard(game)` for a visit. Set its `kind` to `"encounter"` for a meeting that waits for the local shelf and Bernard’s introduction. On completion `onTalk(game, kind, island, choice, passQueues)` receives `"visit"` or `"encounter"` accordingly. |
| `canOffer`, `onClaim`, `onAnswer` | Gate a problem step with `canOffer`. `onClaim` runs after taking an island. `onAnswer(game, answer, actions)`, `stage` and `instead` receive `perksOf`, `loseShip` and `fight` at play time. `home`, `peaceful` and `localTerms` are Arcadia’s exceptions. |
| `onBattle` | Each sea with a record can respond to a battle result through `onBattle(game, how, takeIsland)`. A win with spoils sends `"won"` before looting and `"spoils"` once the last prize is dealt with. Check the sea’s facts to identify its opponent. |

Copy cases from `test/sim/sea-data.test.ts`, `test/sim/reasonable-story.test.ts`,
`test/render/sea-data.test.ts` and `e2e/reasonable-story.spec.ts`. Check every route, deferred
choices, saves mid-speech, 200% text and reduced motion. Leave the save version, replay hash,
planet data, shared screens and Ur-Gamesh’s files alone.
