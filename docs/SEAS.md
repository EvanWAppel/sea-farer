# Adding a sea

Export one [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). Keep words and numbers in content.
Avoid cycles in `src/sim/seas/<sea>.ts` with type-only claiming imports,
`<sea>-words.ts` and [SeaTools](../src/sim/sea-tools.ts).

## Chart order

[New games](../src/sim/frozen.ts) thaw 0–152, name Arcadia, place coal and
append stops 153–192. Each pass follows registry order.

1. Rename `former` to `sea`. Centre-relative `islets` include Lid 193.
2. Name landmarks before `contacts`. Contact `former` renames islands,
   `rock` adds one at absolute coordinates (Tinder 194).
3. Run `chart(world, add, holdings?)` without `former` (Between 195), then with
   it (Slurp 196, Back in Five 197, Composure 198). Append in decision order.
   Name each `add(world, point)`. Only `former` plus `chart` updates old frozen
   saves and credits holdings. Set `home` to require a matching home name.
   Keep existing IDs and never add missing stopovers.
4. `combineShores` moves sites from `from` or `landmark` to `onto` within
   one sea. Leave ports alone. Story places follow. **Use IDs. Positions change.**

Use `plate` for chart art, `colours` for [UI plates](backlog/ui-polish.md)
(4.5:1). Keep the shared sheet, type and controls. Never use `ctx.filter`.

## Talk

- `contact` selects the speaker before memory lookup. `welcome` edits greetings.
  Key `memories` by speaker, `people` and `perks` by ending. `whyAt` names
  the question’s island. Use ` / ` between turns and `[character name]` in speech.
- Use `first` once (`firstAtAnchor` opens automatically), `landing` on visits.
  Set `beforeClaim` to `quiet` without open conflicts, `always` even during one,
  or `ashore` when that scene comes next. `backAboard` ends a visit after replying.
- `visit` adds speech on F (`inspect` leaves Claim first). `aboard` offers visits
  or shelf encounters. Finish in `onTalk`. Use `message` and `replyToMessage` at sea.

## Claims

- Start `problems` at zero. Gate with `canOffer`, `where`, `days`, `elsewhere`
  or `instead`. After purchase or force use `keepAsking` and `afterClaim`.
  Reading grants `pickup`. List extras in `gifts`.
- `activities` adds choices or replaces cards before local `business`.
  While `away`, only the first activity appears. It receives no shore.
  Give choices `says`, optional `after`, costs and `next` (omit to finish).
  `quiet` marks smaller choices, `bar` refuses, `load` sells,
  `act` pays without settlement or `onAnswer`.
- `onClaim` follows possession unless `unfinished` delays it.
  `onSolved(game, id, tools, answer?)` sees solutions everywhere, including passengers leaving.
- `conflict` reserves its host unless `all` or the host has a problem.
  `protectedClaims` prevents raids and rival capture of the host.
  Preserve original `as` keys. `prepare` returns or hides a step.
  `defer` calls `onAnswer` without settling. Use `defer: "challenge"`
  for local fights, `challenge` for compulsory duels, `force` for assault.
  Answering or leaving the last turn spends a `button` unless `untilWon`.
- Key `wares` by island. Offer shop keys, drives or items (`gives` or
  `fitted` and `fit`). Check `available`, `goods`, `showLevel` and `fittedFirst`.

## Sailing

- `onSail` and `onFish` run locally. Remembered seas receive `onAnchor`
  once per landing worldwide, `onBattle` for rounds, results and spoils,
  `onTick` each claims pass and `onLoss(game, cargo?)` for goods or the
  whole ship (cargo omitted). `leak` scales leak damage. Use
  `tools.countsAsSea(region)` for once-per-sea effects.
- Use `beforeLanding` locally (`remember` or `unrecorded`) or everywhere
  (`global`). Validate scalar `facts` with `valid`. Perks affect `loyal`,
  `wary`, `markup`, `recruit` and `effects`.
- Ordinary encounters use `parley` for talks, `honest` to remove bluff and
  `beforeFight` to avert battle. Flagship `lateShot` blocks opening fire.
  `boarding` multiplies boarding strength.

Picker order is rim, written deep seas, inner seas and stops. Copy
[registry](../test/sim/sea-registry.test.ts), sim, render and browser tests.
Check routes, mid-speech saves, 200% text and reduced motion. Use `claimAround`
for surrounding claims. Preserve save version and replay hash.
