# Adding a sea

Export [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). Deep starts appear automatically.
In `src/sim/seas/<sea>.ts` import claiming types and `<sea>-words.ts` (words
and numbers). Avoid cycles with [SeaTools](../src/sim/sea-tools.ts) methods
`written(world, region)` and `remember(game, { sea: SEA })`.

## Chart order

[New games](../src/sim/frozen.ts) thaw islands 0–152, name Arcadia, place its
coal and append stopovers 153–192. Each pass follows registry order.

1. Rename `former` to `sea`. Add circular `islets` relative to its centre (Lid).
2. Name landmarks before `contacts`. A contact’s `former` renames an island,
   `rock` adds one at absolute coordinates (Tinder).
3. Run `chart(world, add)` without `former` (Between), then with it (Slurp).
   Name what `add(world, point)` returns. Append after Slurp in decision order.
   Lid through Slurp keep IDs 193–196. D-168 to D-170 reuse islands.
   Only `former` plus `chart` updates older frozen saves. Accept `facts.priorHost`
   matching the host ID in `valid`. Saves never acquire stopovers.
4. `combineShores` moves sites from `from` or `landmark` to `onto` within one sea.
   Leave ports alone. Story places follow. **Use IDs. Positions change.**

Use `plate` for chart art, `colours` for [UI plates](backlog/ui-polish.md)
(4.5:1). Keep the shared sheet, type and controls. Never use `ctx.filter`.

## Talk

- `contact` picks the speaker. `welcome` edits greetings. A remembered sea’s
  `standIn` bypasses memories and `welcome`. Use `tools.localMemory(game, id)`
  for leads. Key `memories` by speaker, `people` and `perks` by ending.
- Use `speakers` per original line, ` / ` between turns and `[character name]`.
  Use `first` once (`firstAtAnchor` opens automatically), `landing` on returns.
  `beforeClaim` accepts `quiet` (no open conflicts), `always` or `ashore` (that scene next).
- `visit` adds speech on F (`inspect` leaves Claim first). `aboard` offers visits
  or shelf encounters. Finish in `onTalk`. `message` and `replyToMessage` work in battle.

## Claims

- Start `problems` at zero. Gate with `canOffer`, `where`, `days`, `elsewhere`
  or `instead`. After purchase or force use `keepAsking` and `afterClaim`.
  Reading grants `pickup`. List extras in `gifts`.
- `activities` adds choices or replaces cards anywhere. Then `business` supplies
  the local card. `locked` requires completion. `tilt` needs motion enabled.
  Write `says`, optional `after`, costs and `next`. Omit `next` to finish.
  `bar` refuses, `load` sells, `act` pays without settlement or `onAnswer`.
- Reserve the `conflict` host unless `all`. Keep ending keys (`as`) on original
  choices. `prepare` returns a step or undefined. `defer` calls `onAnswer` without
  settling. Use `defer: "challenge"` for local fights, `challenge` for compulsory
  duels. Assault (`force`) settles only with `as`. `onClaim` follows possession.
  Answering or leaving the last turn spends a `button` unless `untilWon`.
- Key `wares` by island. Offer shop keys, drives or items (`gives` or `fitted`
  and `fit`). Check `available`, `goods`, `showLevel` and `fittedFirst`.

## Sailing

`onSail` and `onFish` are local. Remembered seas receive `onAnchor(game, id, tools)` even abroad,
`onBattle` for rounds, results and final spoils, and `onTick` each claims pass.
Before recording, use `beforeLanding` locally (`remember` or `unrecorded`) or
everywhere (`global`). Check scalar `facts` with `valid`. Perks affect `loyal`,
`wary`, `markup`, `recruit` and `effects`.

Copy [registry](../test/sim/sea-registry.test.ts), sim, render and browser tests.
Check routes, mid-speech saves, 200% text and reduced motion. Use `claimAround`
for claims around a host. Preserve save version and replay hash.
