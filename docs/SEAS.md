# Adding a sea

Add new [play routes](PLAY.md), [questions](QUESTIONS.md) and [missing pictures](PORTRAITS.md) to those lists. Keep one summary per list in `BLOCKED.md`.

Export [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). Keep words and numbers in content.
In `src/sim/seas/<sea>.ts` use type-only claiming imports and
[SeaTools](../src/sim/sea-tools.ts) inside hooks to avoid cycles.

## Chart order

[New games](../src/sim/frozen.ts) start with 0–152, Arcadia’s coal and stopovers 153–192.

1. Rename `former` to `sea`. Place centre-relative `islets` (Lid 193).
2. Name landmarks before `contacts`. Contact `former` renames islands.
   `rock` uses absolute coordinates (Tinder 194).
3. Run `chart(world, add, holdings?)` without `former` (Between 195), then with it.
   Set `chartOrder` to the decision number. Name what `add(world, point, preferredId)`
   returns. Slurp 196, Bated 197, High Dudgeon 198, Back in Five 199, Composure 200.
4. `combineShores` moves sites within one sea. Leave ports alone. Story places follow.
   **Use IDs. Positions change.**

Only `former` plus `chart` updates frozen saves and credits holdings. Match `home`
if set. Occupied IDs stay put. Never add missing stopovers.

Use `plate` for art, `colours` for [UI plates](backlog/ui-polish.md) (4.5:1).
Never use canvas `ctx.filter`.

## Talk and claims

| Where | Hooks |
|---|---|
| `tools.localMemory(game, id)` | `contact` picks the speaker. `standIn` bypasses `memories` and `welcome`. Key `people` and `perks` by ending. `whyAt` sets the question’s island. |
| Speech | `speakers` per line, ` / ` between turns, `[character name]`. `first` once (`firstAtAnchor` automatically), `landing` on visits. `beforeClaim` takes `quiet`, `always` or `ashore`. |
| F | `visit` (`inspect` after Claim, `visitWhenShut` for closed ports). `backAboard` ends visits. Finish in `onTalk`. |
| `problems` from zero | `canOffer`, `where`, `days`, `elsewhere`, `instead`. After purchase or force use `keepAsking` and `afterClaim`. Reading grants `pickup`. Extras in `gifts`. |
| `activities` before `business` | While `away`, offer one activity without a shore. `locked` requires completion, `tilt` motion. Close with `onLeave`. |
| Answers | `says`, optional `after`, costs and `next` (omit to finish). `bar` refuses, `load` sells, `act` pays without settlement. |
| Ownership | `unfinished` delays `onClaim`. `onSolved` sees solutions worldwide. `protectedClaims` blocks raids and rival host capture. |
| `conflict` | Reserve host unless `all` or a host problem applies. Preserve `as`. `prepare` returns or hides steps. `defer` calls `onAnswer` without settling. Last turn spends `button` unless `untilWon`. |
| Early occupation | `tools.takeIsland`, `tools.defeat` (optional `"reset"`), `conflict.occupied(game, id)`. Otherwise accept inherited `facts.priorHost` in `valid`. |
| Sales | `wares` by island, `marketWare` at open markets. Items use `gives` or `fitted` and `fit`. |

## Sailing

- `onSail` and `onFish` run locally. Remembered seas get `onAnchor` worldwide,
  `onBattle`, `onTick` and `onCargoLoss`. `onLoss(game, cause, remember)` needs
  a conflict host, even before visiting. Revivals keep cargo. `leak` scales damage.
- Start abroad with `rememberAt`. Set `beforeLanding` locally (`remember` or
  `unrecorded`) or everywhere (`global`). Check scalar facts in `valid`.
  Use `tools.countsAsSea(region)` for once-per-sea effects.
- `aboard` offers visits or encounters. `safePassage` blocks named encounters.
  Ordinary encounters use `parley`, `honest` and `beforeFight`. Use `defer: "challenge"`
  locally, `challenge` for compulsory duels. `force` settles only with `as`.
- `effects` run locally before landing and worldwide once remembered.

Picker order is rim, all eight deep seas, written inner seas and written stops.
Copy [registry](../test/sim/sea-registry.test.ts), sim, render and browser tests.
Use `claimAround`. Check routes, mid-speech saves, 200% text and reduced motion.
Preserve save version and replay hash.
