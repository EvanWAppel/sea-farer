# Adding a sea

Export one [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). Keep words and numbers in content.
Write pure hooks in `src/sim/seas/<sea>.ts`. Import claiming types and the words
file. Use [SeaTools](../src/sim/sea-tools.ts) for `written(world, region)` and
`remember(game, { sea: SEA })` to avoid importing your own definition.

## Chart order

[New games](../src/sim/frozen.ts) thaw islands 0–152, name Arcadia, place its
coal and append stopovers 153–192. Each pass follows registry order.

1. Rename `former` to `sea`. Add circular `islets` relative to its centre (Lid).
2. Name landmarks before `contacts`. A contact’s `former` renames an island.
   Its `rock` adds one at absolute coordinates (Tinder).
3. Run `chart(world, add)` without `former` (Between), then with it (Slurp).
   Name what `add(world, point)` returns. Lid through Slurp keep IDs 193–196.
   Append new islands after Slurp in decision order. D-168 and D-169 reuse islands.
   Only `former` plus `chart` updates older frozen charts. Accept `facts.priorHost`
   in `valid` for an existing claim on the host. Saves never acquire stopovers.
4. `combineShores` moves sites from `from` or `landmark` to `onto` within one sea.
   Leave ports alone. Story places follow. **Use IDs. Positions change.**

Use `plate` for chart art, `colours` for [UI plates](backlog/ui-polish.md)
(4.5:1). Keep the shared sheet, type and controls.

## Talk

- `contact` picks the speaker. `welcome` edits greetings. A remembered sea’s
  `standIn` replaces the speaker and bypasses both their memories and `welcome`.
  Use `tools.localMemory(game, id)` for leads.
  Key `memories` by speaker, `people` and `perks` by ending. Use ` / ` between
  turns and `[character name]` in speech.
- Use `first` once (`firstAtAnchor` opens automatically), `landing` on returns.
  Set `beforeClaim` to `quiet` without open conflicts, `always` even during one,
  or `ashore` only when that scene comes next.
- `visit` adds speech on F (`inspect` leaves Claim first). `aboard` offers visits
  or shelf encounters. Finish in `onTalk`. `message` and `replyToMessage` work in battle.

## Claims

- Start `problems` at zero. Gate with `canOffer`, `where`, `days`, `elsewhere`
  or `instead`. After purchase or force use `keepAsking` and `afterClaim`.
  Reading grants `pickup`. List extras in `gifts`.
- `activities` adds choices or replaces cards anywhere. Then `business` supplies
  the local card. Write `says`, optional `after`, costs and `next`. Omit `next`
  to finish. `bar` refuses, `load` sells, `act` pays without settlement or
  `onAnswer`. `onClaim` follows possession.
- Reserve the `conflict` host unless `all`. Keep ending keys (`as`) on original
  choices. `prepare` returns a step or undefined to hide it. `defer` calls
  `onAnswer` without settling. Use `defer: "challenge"` for local fights,
  `challenge` for compulsory duels, `force` for assault. Answering or leaving
  the last turn spends a `button` unless `untilWon`.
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
for fixtures that claim every island around a host. Preserve save version and replay hash.

Never use `ctx.filter`. Safari lacks canvas filters. Repeat faint shapes for soft edges.
