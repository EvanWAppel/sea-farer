# Adding a sea

Export [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). Written deep seas appear in test games.
Keep words and numbers in `<sea>-words.ts`. In `src/sim/seas/<sea>.ts` import
only types from claiming. Avoid cycles with [SeaTools](../src/sim/sea-tools.ts)
inside hooks. Use `written(world, region)` and `remember(game, { sea: SEA })`.

## Chart order

[New games](../src/sim/frozen.ts) start with islands 0–152, Arcadia’s coal
and stopovers 153–192. Each pass follows registry order.

1. Rename `former` to `sea`. Place `islets` relative to its centre (Lid 193).
2. Name landmarks before `contacts`. A contact’s `former` renames an island.
   Its `rock` adds one at absolute coordinates (Tinder 194).
3. Run `chart(world, add)` without `former` (Between 195), then with it
   (Slurp 196, Bated 197). Append in decision order. D-168 through D-170
   reuse islands. Name what `add(world, point, preferredId)` returns.
   Occupied IDs stay put. Only `former` plus `chart` updates older frozen
   saves and credits holdings. In `valid`, accept the host ID in
   `facts.priorHost`. Saves never acquire stopovers.
4. `combineShores` moves sites from `from` or `landmark` to `onto` within one sea.
   Leave ports alone. Story places follow. **Use IDs. Positions change.**

Use `plate` for chart art and `colours` for [UI plates](backlog/ui-polish.md)
(4.5:1). Keep shared controls and type. Never use `ctx.filter`.

## Talk

- `contact` picks the speaker. `welcome` edits greetings. A remembered sea’s
  `standIn` bypasses both memories and `welcome`. Use `tools.localMemory(game, id)`
  for leads. Key `memories` by speaker, `people` and `perks` by ending.
- Use `speakers` per original line, ` / ` between turns and `[character name]`.
  Use `first` once (`firstAtAnchor` opens automatically), `landing` on returns.
  Set `beforeClaim` to `quiet` (no open conflicts), `always` or `ashore` (that scene next).
- `visit` adds speech on F (`inspect` leaves Claim first). `aboard` offers visits
  or shelf encounters. `safePassage` blocks named encounters. Finish in `onTalk`.
  Use `message` and `replyToMessage` in battle.

## Claims

- Start `problems` at zero. Gate with `canOffer`, `where`, `days`, `elsewhere`
  or `instead`. After purchase or force use `keepAsking` and `afterClaim`.
  Reading grants `pickup`. List extras in `gifts`.
- `activities` adds choices or replaces cards before local `business`.
  `locked` requires completion. `tilt` needs motion enabled.
  Write `says`, optional `after`, costs and `next`. Omit `next` to finish.
  `bar` refuses, `load` sells, `act` pays without settlement or `onAnswer`.
- Reserve the `conflict` host unless `all`. Keep ending keys (`as`) on original
  choices. `prepare` returns a step or undefined. `defer` calls `onAnswer` without
  settling. Use `defer: "challenge"` for local fights, `challenge` for compulsory
  duels. `force` settles only with `as`. `onClaim` follows possession.
  Answering or leaving the last turn spends a `button` unless `untilWon`.
- Key `wares` by island. Offer shop keys, drives or items (`gives` or `fitted`
  and `fit`). Check `available`, `goods`, `showLevel` and `fittedFirst`.

## Sailing

- `onSail` and `onFish` are local. With a conflict host, `onLoss` runs even before visiting.
- Remembered seas receive `onAnchor(game, id, tools)` even abroad, `onBattle`
  for rounds, results and final spoils, and `onTick` each claims pass.
  For earlier ticks set `beforeLanding` locally (`remember` or `unrecorded`)
  or everywhere (`global`). Check scalar `facts` with `valid`.
- `tools.challenge(game, name, kind, gear, range, options)` takes optional
  `alone` or `escort`, plus `hands`, `band` and `rig`. `tools.breakOff` ends
  fights without spoils.
- Perks affect `loyal`, `wary`, `markup`, `recruit` and `effects`.

Copy [registry](../test/sim/sea-registry.test.ts), sim, render and browser tests.
Check routes, mid-speech saves, 200% text and reduced motion. Use `claimAround`
for conflict fixtures. Preserve save version and replay hash.
