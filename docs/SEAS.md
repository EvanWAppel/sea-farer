# Adding a sea

Export one [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`
through [seas.ts](../src/content/seas.ts). Keep words and numbers there.
Write pure hooks in `src/sim/seas/<sea>.ts`. Import claiming types only. Use
content and [SeaTools](../src/sim/sea-tools.ts) inside functions to avoid cycles.

## Chart order

[New games](../src/sim/frozen.ts) thaw 0–152, name Arcadia, place coal and append
stopovers 153–192. Each pass uses registry order. Append after 196 in decision order.

1. Rename `former` to `sea`. Add circular `islets` relative to centre (Lid 193).
2. Name landmarks before `contacts`. A contact’s `former` renames an island.
   Its `rock` uses absolute coordinates (Tinder 194).
3. Run `chart(world, add)` without `former` (Between 195), then with it (Slurp 196).
   Name what `add(world, point)` returns. Only `former` plus `chart` updates
   frozen saves and credits holdings. Match `home` if set. Never add stopovers to saves.
4. `combineShores` moves sites from `from` or `landmark` to `onto` within one sea.
   Leave ports alone. Story places follow. **Use IDs. Positions change.**

Use `plate` for art, `colours` for [UI plates](backlog/ui-polish.md) (4.5:1).
Keep shared styles and controls. Never use canvas `ctx.filter`. Layer faint shapes.

## Talk

- `contact` selects the speaker before lookup. `welcome` edits greetings.
  Key `memories` by speaker, `people` and `perks` by ending.
  Use ` / ` between turns and `[character name]` in speech.
- Use `first` once (`firstAtAnchor` opens automatically), `landing` on returns.
  Set `beforeClaim` to `quiet` without open conflicts, `always` even during one,
  or `ashore` only when that scene comes next.
- `visit` adds speech on F (`inspect` leaves Claim first, `visitWhenShut` allows
  closed ports). `aboard` offers visits or shelf encounters. Finish in `onTalk`.
  `message` and `replyToMessage` work in battle.

## Claims

- Start `problems` at zero. Gate with `canOffer`, `where`, `days`, `elsewhere`
  or `instead`. After purchase or force use `keepAsking` and `afterClaim`.
  Reading grants `pickup`. List extras in `gifts`.
- `activities` adds choices or replaces cards before local `business`. Write
  `says`, optional `after`, costs and `next`. Omit `next` to finish. `bar` refuses,
  `load` sells, `act` pays without settlement or `onAnswer`. `onClaim` follows
  possession. `onLeave` runs on closing the last turn.
- Reserve the `conflict` host unless `all`. Keep ending keys (`as`) on original
  choices. `prepare` returns a step or undefined to hide it. `defer` calls
  `onAnswer` without settling. Use `defer: "challenge"` for local fights,
  `challenge` for compulsory duels, `force` for assault. Answering or leaving
  the last turn spends a `button` unless `untilWon`.
- Taking a home port before the choice? In `act` call `tools.takeIsland` and
  `tools.defeat` (pass `"reset"` to clear terms). For saves, check the claim
  in `conflict.occupied(game, island)`.
- Key `wares` by island. Offer shop keys, drives or items (`gives` or `fitted`
  and `fit`). Use `marketWare` with `fit` for all open markets. Check `available`,
  `goods`, `showLevel` and `fittedFirst`.

## Sailing

- Local hooks are `onSail` and `onFish`. Remembered seas receive `onAnchor`
  even abroad, `onBattle` for rounds, results and spoils, `onTick` each claims pass.
- Start memory abroad with `rememberAt`. Run early ticks with `beforeLanding`
  locally (`remember` or `unrecorded`) or everywhere (`global`).
- Check scalar `facts` with `valid`. Perks use `loyal`, `loyalEverywhere`, `wary`,
  `markup`, `recruit` and `effects`. Use `sheltered` for harbour safety, `absorbHit`
  for incoming fire, `opposition` for enemy effects and `victory` per beaten boat.

Copy [registry](../test/sim/sea-registry.test.ts), sim, render and browser tests.
Check routes, mid-speech saves, 200% text and reduced motion. Use `claimAround`
for eight-claim fixtures. Preserve save version and replay hash.
