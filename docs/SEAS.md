# Adding a sea

Export one [SeaClaims](../src/content/claiming.ts) from `src/content/seas/<sea>.ts`.
Re-export it in [seas.ts](../src/content/seas.ts). Every export is installed.
Keep words, numbers, `colours` and `plate` in content. Declare pure hook functions in
`src/sim/seas/<sea>.ts`. Import types only from claiming. Read content inside functions
and use [SeaTools](../src/sim/sea-tools.ts) at call time to avoid import cycles.

## Chart

- Key `sea` by chart name. On new charts `former` renames a sea, then `islets`
  adds circles relative to its centre. Landmark names precede `contacts`.
  A contact’s `former` renames an island. Its `rock` adds one at absolute coordinates.
- For custom placement use `chart(world, add)`. Name the island returned by
  `add(world, point)`. With both `former` and `chart`, older saves rename the sea too.
  Frozen saves also run `chart` and credit holdings.
- `combineShores` runs last on new charts. Move sites from `from` or `landmark` to
  `onto` in the same sea. Leave ports alone. **Look up islands by ID. Positions change.**

## Conversation

- Give contacts names, greetings, descriptions and portrait paths. `contact` chooses
  the speaker before memory lookup. `welcome` edits the opening and remembered line.
- Use `first` once, `landing` on returns. `firstAtAnchor` opens automatically.
  To speak before Claim set `beforeClaim` to `quiet` without an open conflict,
  `always` even during one, or `ashore` only if that speech comes next.
- `visit` adds a labelled speech on F. Use `inspect` to leave Claim first.
  `aboard` offers visits or shelf encounters. Finish in `onTalk`.
  `message` and `replyToMessage` work even in battle.
- Key `memories` by speaker, `people` and `perks` by ending. A spaced slash
  separates turns. Use `[character name]` in speech lines and replies.

## Claims

- Start `problems` at zero. Gate with `canOffer`, `where`, `days`, `elsewhere`
  or `instead`. Use `keepAsking` and `afterClaim` after purchase or force.
  `pickup` happens on reading. List extra story items in `gifts`.
- `activities` adds choices or replaces cards anywhere. Then `business` returns
  the whole local card. Write `says`, optional `after`, costs and `next`.
  Omit `next` to finish. `bar` refuses, `load` sells, `act` pays costs and
  bypasses settlement and `onAnswer`. `onClaim` follows possession.
- Reserve the `conflict` host unless `all`. Keep ending keys (`as`) on original
  choices. `prepare` returns a step or undefined to hide it. `defer` calls
  `onAnswer` without settling. Use `defer: "challenge"` for a local fight,
  `challenge` for a required duel before choosing, `force` for assault.
  A one-use `button` lasts until answering or leaving the last turn.
  Use `untilWon` to repeat it.
- Key `wares` by island. Use a shop key, drive, or item with `gives` or `fitted` and `fit`.
  Check `available` and `goods`. Use `showLevel: false` for custom pitches and
  `fittedFirst` to check the drive before level.

## At sea

`onSail` and `onFish` are local. Remembered seas receive `onAnchor` even abroad,
`onBattle` for rounds, results and final spoils, and `onTick` each claims pass.
Before a record exists use `beforeLanding` locally (`remember` or `unrecorded`)
or everywhere (`global`). Check scalar `facts` with `valid`. Perks can change
`loyal`, `wary`, `markup`, `recruit` and `effects`.

Copy [registry tests](../test/sim/sea-registry.test.ts) and the nearest sea’s
simulation, render and browser tests. Check routes, saves mid-speech,
200% text and reduced motion. Preserve the save version and replay hash.
