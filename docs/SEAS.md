# Adding a sea

1. Add `src/content/seas/<sea>.ts`. Export one named constant typed `SeaClaims` from
   `../claiming` (type-only import). Keep the words, names, art settings and numbers here.
2. Add one line to `src/content/seas.ts`, e.g. `export { reasonable } from "./seas/reasonable";`.
   Only sea definitions belong in this registry. Every export is installed.
3. For a special rule, import pure functions from `src/sim/seas/<sea>.ts` into the definition.
   Read content inside those functions. Avoid reading the registry during module setup.

| Field | What it does |
|---|---|
| `sea`, `former`, `contacts` | Use the chart name as the permanent key. `former` renames a sea or island on new charts. Give each contact an island, name, greeting, portrait path and description. Optional wary and warm lines fall back to the greeting. Set `opening` for a fixed introduction. Use `welcome(game, contact, perkNames)` to change part of a contact’s card. The contact includes the current opening. Remembered lines take precedence. |
| `islets`, `prepare` | For a sea with `former`, list round islets by name, nick, x and y from the sea centre, and radius. After landmark names are applied, `prepare(world, withRock)` can place or rename islands. Use the returned island list from `withRock`. Keep existing IDs and landmarks. |
| `combineShores` | On new charts, move a spare island's sites to another shore in the same sea and keep the surviving IDs. Use `{ from, onto }` for an ordinary island like the one beside Sapog, or `{ landmark, onto }` for a landmark ID like `orchard` and its sites. Leave ports in place. Combine shores after all `prepare` calls. Look up islands by ID, since positions can change. |
| `first`, `problems` | Optional first landing speech, then one problem per island. Steps start at zero. Set `where`, `days`, `elsewhere` or `instead` for errands, `keepAsking` and `afterClaim` for business after purchase or force. |
| `landing`, `beforeClaim` | After `first`, return a speech from `landing(game, islandId)` for a repeat welcome. Its speaker defaults to the contact. Set `beforeClaim` to true to show either welcome before Claim when no conflict is open. Use `"always"` to speak even when a conflict is open. |
| `visit` | Return a speech with a button label for optional business ashore. It takes priority over opening a local claim on F. Set `kind: "inspect"` for a clue that leaves that priority with Claim. Record either in `onTalk`. |
| `message`, `replyToMessage` | The first sea with a message uses the shared conversation cursor, even in battle. Handle the choice or null in `replyToMessage` instead of `onTalk`. |
| `choices` | Write `says`, optional `after`, `log`, `costs`, story items to `give` or `take`, and `next`. Omit `next` to finish. `remember` overrides the remembered answer index. A spaced slash in speech marks a turn. |
| `business`, `bar`, `action`, `load` | `business(game, islandName)` adds choices alongside the local problem or after it. An answer's `bar` returns a refusal or null. Use `action` to run a separate errand or `load` to sell a good for coin if it fits. Both bypass ordinary payment and settlement. |
| `conflict`, `all`, `perks` | Reserve the ruler’s island, or set `all` for a host with an ordinary problem. Give each ending a stable `as` key. Key perks by ending, with `name` and `does`. |
| `conflict.prepare` | Takes the game, original conflict, perk names, the anchored island's name if any, then `SeaTools`. Return the current step, with `where` for a particular stop, or `undefined` to hide it. Keep every ordinary ending's `as` on the original choices for save checks. Use `defer` to pay costs and call `onAnswer` while leaving the conflict open. Use `defer: "challenge"` for a fight in the host sea. Start it with `tools.challenge` and settle on victory in `onBattle`. |
| `conflict.force` | Once the conflict opens, allow an assault. Supply the defending boat's `name`, the ending `as` and the victory `log`. |
| `button` | Set `at` to `"conflict"` or `{ island, step }`, plus `says` and `result` (works, refused, kills). A working button with `as` settles. Without it, use `onAnswer` for the side effect. Set `untilWon` only when specified. |
| `memories` | Key by contact name. Give `topics`, `bought`, `force`, `grudge`, `amends` (label including cost, costs and lines), recalled `answers` by index, and `greetings` and `second` by ending. |
| `boughtOnlyWhileOpen` | Set this beside `bought` if the speech assumes the problem is still open. Otherwise the contact can say it on a later purchase. |
| Gifts | Buying an island back keeps gifts collected for amends. Use `onTalk` to take them when the player makes amends. |
| Names | Write `[character name]` in `Speech.lines` or an answer's `reply`. The game splits the turns before inserting the name, so a slash in the name stays there. |
| First page | Keep the opening and greeting short. They get their own page if the first turn would take the total past 62 words. |
| `people` | Key by ending. Supply `why` and `letter` speeches with three answers each, then `replies` by letter answer. Speech takes `lines`, optional `scene`, `speaker` and answers with `label` and `reply`. |
| `wares`, `plate` | Key sales by island. Drive offers take drive ID, level, coin, name and description (`about`). For a fitting replace the drive with `item`, `fitted` and `fit`. Either can require `goods` or check `available`. A plate uses wash and ink colours and small SVG paths in `motifs`. Omit for the usual chart. |
| Claims and talk | `canOffer` gates a step. `onFish` runs for each load the flagship catches in this sea. `onClaim` runs after taking the island. `onAnswer` handles committed choices. `onTalk` receives a `TalkKind` (including distinct `first`, `landing`, `visit` and `inspect`), island ID if any and choice or null. Return events when the talk changes the world. |
| Time and travel | `onTick` runs once the sea has a record, or from the start with `beforeLanding`. `onSail` runs in the current sea. `onAnchor` runs at coasts, including foreign ones once remembered. Return any events it produces. Set `firstAtAnchor` to open `first` on anchoring. `onBattle` receives battle events for remembered seas. |
| Perks | `loyal` sets a floor on local stability. `wary` changes reception. `markup` adds to the market margin. `recruit` can replace a new hand’s origin. `effects` adjusts the flagship’s combined effects. Check the sea’s facts even when the ship is abroad. |

`conflict.prepare`, `fit`, `onAnswer`, `onTalk`, `replyToMessage`, `onBattle` and `onTick` receive
[`SeaTools`](../src/sim/sea-tools.ts) last. Use these helpers at call time to avoid loading
the registry in a circle. Keep extra scalar facts under `game.seas[sea].facts` and check them
with `valid`. `home`, `peaceful` and `localTerms` are Arcadia’s exceptions.

Copy cases from `test/sim/sea-data.test.ts`, `test/sim/reasonable-story.test.ts`,
`test/render/sea-data.test.ts` and `e2e/reasonable-story.spec.ts`. Check every route, deferred
choices, saves mid-speech, 200% text and reduced motion. Leave the save version, replay hash,
planet data, shared screens and Ur-Gamesh’s files alone.
