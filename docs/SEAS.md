# Adding a sea

Export one [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). Keep words and numbers in content.
Avoid cycles in `src/sim/seas/<sea>.ts` with type-only claiming imports,
`<sea>-words.ts` and [SeaTools](../src/sim/sea-tools.ts).

## Chart order

[New games](../src/sim/frozen.ts) thaw 0–152, name Arcadia, place coal and
append stops 153–192.

1. Rename `former` to `sea`. Centre-relative `islets` include Lid 193.
2. Name landmarks before `contacts`. Contact `former` renames islands,
   `rock` adds one at absolute coordinates (Tinder 194).
3. Run `chart(world, add, holdings?)` without `former` (Between 195), then with
   it (Slurp 196). **Set `chartOrder` to the decision number** for new islands.
   Name each `add(world, point)`. D-172 adds High Dudgeon 197, D-173
   Back in Five 198 and D-176 Composure 199.
4. `combineShores` moves sites from `from` or `landmark` to `onto` within
   one sea. Leave ports alone. Story places follow. **Use IDs. Positions change.**

Only `former` plus `chart` updates frozen saves and credits holdings. Require
a matching `home` if needed. Preserve IDs. Never add missing stopovers.

Use `plate` for art, `colours` for [UI plates](backlog/ui-polish.md) (4.5:1).
Keep shared controls, type and sheet. Never use `ctx.filter`.

## Talk

- Choose `contact` before memory lookup. Edit greetings in `welcome`. Key
  `memories` by speaker, `people` and `perks` by ending. Perks can check
  `active(game)`. Set `whyAt` for the question’s island.
- Use ` / ` between turns and `[character name]` in speech. Play `first` once
  (`firstAtAnchor` opens automatically), `landing` on visits. Set `beforeClaim`
  to `quiet` without open conflicts, `always` even during one, or `ashore`
  when that scene comes next. `backAboard` ends visits.
- `visit` adds speech on F (`inspect` leaves Claim first). Use `aboard` for shelf
  encounters, `onTalk` to finish, `message` and `replyToMessage` at sea.

## Claims

- Gate zero-based `problems` with `canOffer`, `where`, `days`, `elsewhere` or
  `instead`. After purchase or force use `keepAsking` and `afterClaim`. Reading
  grants `pickup`. List extras in `gifts`.
- `activities` precedes local `business`. While `away`, show only the first
  activity without a shore. Choices take `says`, optional `after`, costs and
  `next` (omit to finish). `quiet` marks smaller choices, `bar` refuses, `load`
  sells, `act` pays without settlement or `onAnswer`.
- `onClaim` follows possession unless `unfinished` delays it.
  `onSolved(game, id, tools, answer?)` sees solutions worldwide, including departing passengers.
- `conflict` reserves its host unless `all` or a host problem applies.
  Use `taken(game, id)` for early ownership. `protectedClaims` blocks raids
  and rival host capture. Preserve `as` keys. `prepare` returns or hides steps.
  `defer` calls `onAnswer` without settling. Use `defer: "challenge"` for local
  fights, `challenge` for compulsory duels, `force` for assault.
  Leaving or answering the last turn spends a `button` unless `untilWon`.
- Key `wares` by island. Offer shop keys, drives or items (`gives` or
  `fitted` and `fit`). Check `available`, `goods`, `showLevel` and `fittedFirst`.

## Sailing

- `onSail` and `onFish` run locally. Remembered seas receive `onAnchor`
  once per landing worldwide, `onBattle` for rounds, results and spoils,
  `onTick` each claims pass and `onLoss(game, cargo?)` for lost goods or
  ships (omit cargo). Revivals keep cargo. For story falls use
  `tools.loseShip(game, "lost-over-rim")`. `leak` scales leak damage.
- Use `tools.countsAsSea(region)` for once-per-sea effects. Set `beforeLanding`
  locally (`remember` or `unrecorded`) or everywhere (`global`). Validate scalar
  `facts` with `valid`. Perks affect `loyal`, `wary`, `markup`, `recruit` and `effects`.
- Ordinary encounters use `parley` for talks, `honest` to remove bluff and
  `beforeFight` to avert battle. On the flagship `lateShot` blocks opening
  fire and `boarding` multipliers stack.

Picker order is rim, written deep seas, inner seas and stops. Copy
[registry](../test/sim/sea-registry.test.ts), sim, render and browser tests.
Check routes, mid-speech saves, 200% text and reduced motion. Use `claimAround`
for surrounding claims. Preserve save version and replay hash.
