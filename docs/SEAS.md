# Adding a sea

Export [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). The picker includes written deep and inner seas.
Keep words and numbers in content. In `src/sim/seas/<sea>.ts`
import claiming types only. Use [SeaTools](../src/sim/sea-tools.ts) inside hooks
to avoid cycles.

## Chart order

[New games](../src/sim/frozen.ts) start with 0–152, Arcadia’s coal and stopovers
153–192. Each pass follows registry order.

1. Rename `former` to `sea`. Place `islets` relative to centre (Lid 193).
2. Name landmarks before `contacts`. Use `former` to rename,
   `rock` for absolute coordinates (Tinder 194).
3. Run `chart(world, add)` without `former` (Between 195), then with it
   (Slurp 196, Bated 197). Append in decision order. Name what
   `add(world, point, preferredId)` returns. Occupied IDs stay put.
4. `combineShores` moves sites from `from` or `landmark` to `onto` within one sea.
   Leave ports alone. Story places follow. **Use IDs. Positions change.**

Frozen saves need `former`, `chart` and matching `home` if set.
Accept `facts.priorHost` in `valid` unless `conflict.occupied` recognises the
earlier claim. Never add stopovers to saves.

Use `plate` for art, `colours` for [UI plates](backlog/ui-polish.md) (4.5:1).
Never use canvas `ctx.filter`.

## Talk

- `contact` picks the speaker. `standIn` bypasses memories and `welcome`.
  Use `tools.localMemory(game, id)`. Key `memories` by speaker,
  `people` and `perks` by ending.
- Use `speakers` per line, ` / ` between turns and `[character name]`.
  `first` runs once (`firstAtAnchor` automatically), `landing` on returns.
  Choose `beforeClaim` `quiet` (no open conflicts), `always` or `ashore` (that scene next).
- `visit` on F (`inspect` after Claim, `visitWhenShut` for closed ports).
  `aboard` offers visits or encounters. `safePassage` blocks
  named encounters. Finish in `onTalk`. Use `message` and `replyToMessage` in battle.

## Claims

| Where | Hooks |
|---|---|
| `problems` from zero | `canOffer`, `where`, `days`, `elsewhere`, `instead`. After purchase or force, `keepAsking` and `afterClaim`. Reading grants `pickup`. Extras in `gifts`. |
| `activities` before local `business` | `locked` requires completion. `tilt` needs motion. `onLeave` runs on closing the last turn. |
| Answers | `says`, optional `after`, costs and `next` (omit to finish). `bar` refuses, `load` sells, `act` pays without settlement or `onAnswer`. |
| `conflict` | Reserve host unless `all`. Keep `as` on original choices. `prepare` returns a step or undefined. `defer` calls `onAnswer` without settling. Last turn spends `button` unless `untilWon`. |
| Fights | Use `defer: "challenge"` locally, `challenge` for compulsory duels. `force` settles only with `as`. |
| Early occupation | In `act` call `tools.takeIsland` and `tools.defeat` (`"reset"` clears terms). Pair `onClaim` with `conflict.occupied(game, island)`. |
| `wares` by island | Shop keys, drives, items (`gives` or `fitted` and `fit`). `marketWare` with `fit` reaches open markets. |

## Sailing

- `onSail` and `onFish` are local. `onLoss(game, cause, remember)` needs a conflict
  host, even before visiting. Call `remember()` for memory.
- Remembered seas get `onAnchor(game, id, tools)` even abroad, `onBattle`
  for rounds, results and spoils, and `onTick` each claims pass. Start abroad
  with `rememberAt`. Set `beforeLanding` locally (`remember` or `unrecorded`)
  or everywhere (`global`). Check scalar `facts` with `valid`.
- `tools.challenge` takes `alone` or `escort`, plus `hands`, `band` and `rig`.
  `tools.breakOff` ends fights without spoils.
- Perks use `loyal`, `loyalEverywhere`, `wary`, `markup`, `recruit` and `effects`.
  Use `sheltered` for harbour safety, `absorbHit` for incoming fire,
  `opposition` for enemy effects and `victory` per beaten boat.

Copy [registry](../test/sim/sea-registry.test.ts), sim, render and browser tests.
Check routes, mid-speech saves, 200% text and reduced motion. Use `claimAround`
for conflict fixtures. Preserve save version and replay hash.
