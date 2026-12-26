# Sea Farer — Product Requirements

You start with a sailboat and nothing in the hold. The planet is a flat disc whose sea pours off
the edge, and by the end of the game you own it.

Sea Farer is a single-player browser game about sailing, gathering, crafting, fighting and
holding territory. Its tone is wry science fiction: deadpan, bureaucratic, and full of ancient
machinery nobody understands.

> Status: requirements settled by interview on 2026-12-26 (decision log in §14, trade-offs in
> `DECISIONS.md`). Progress is tracked in `TASKS.md`. Numbers marked *start value* are guesses to
> be tuned by playtest and by the balance bot.

---

## 1. What the player does

1. **Sail** a disc of islands in real time, working with wind and current.
2. **Gather** by anchoring at a site and letting the crew work while the boat sits exposed.
3. **Craft** gear, weapons and eventually bigger ships.
4. **Meet** other boats: trade, talk, ignore or attack. Fights are turn-based on hexes.
5. **Claim** islands, then whole regions. Keep them supplied, defended and visited, or lose them.
6. **Win** by holding most of the disc and settling matters at the hub.

The first hour is deliberately small: a sailboat that can only gather. Crafting the first weapon
is what opens up fighting, and winning fights is what opens up territory.

## 2. Design pillars

- **Every boat was once a sailboat.** Power is earned in visible steps, and each step opens a new
  kind of decision rather than only a bigger number.
- **Holding is harder than taking.** The empire always needs something. Neglect is a choice with
  warnings attached, never a surprise.
- **The map is the game.** Wind, current, islands and borders should be readable at a glance.
- **Straight face.** The world is absurd and nobody in it has noticed.

## 3. The planet

- **Shape.** A disc. The sea flows outward and falls off the rim. Where it goes, and why it hasn't
  run out, is officially not a problem.
- **The hub** is at the centre, sealed until the endgame, with an ancient machine underneath it.
- **Three rings of danger** around it: calm inner waters where you start, contested middle waters,
  and the rim, which is rich and lethal.
- **Current** runs outward and strengthens toward the rim. Past a certain line a starter sailboat
  cannot get back. Going over the edge counts as losing the ship.
- **Size** (*start values*): 24 regions (1 hub, 5 inner, 8 middle, 10 rim) and about 120 islands.
  Radius 12,000 units; a starter sailboat makes about 90 units a second at best.
- **Generation.** Each new game builds a planet from a seed: regions, islands, resources and
  faction starting positions. Hand-designed landmarks and continents are placed into it. The same
  seed always gives the same planet.

## 4. Sailing

- Top-down view. Steer left and right; set sail to furled, half or full.
- **Wind** varies by place and time. Speed depends on the angle to it: slow heading into the wind,
  fastest with it on the side or quarter. You are never completely stuck.
- **Current** moves the boat whatever the sails are doing, unless it is anchored.
- Heavier boats turn wider. Land stops you.
- **Pause** at any time; menus pause the world. Fast-forward at 2× and 4× for long passages.
- A game day lasts 4 real minutes at normal speed (*start value*).

## 5. Gathering and crafting

- **Sites** sit on islands (timber, fibre, ore, provisions) and at sea (fish, salvage, glow).
  Anchor beside one and the crew gathers over game time. Other boats can find you there.
- Sites **run down and recover**, so there is a reason to keep exploring.
- **Holds are limited.** What to carry is a decision.
- Raw goods become refined goods, and refined goods become gear, at ports with the right workshop.
  You start with one port, your home island; claimed and friendly islands can add more.
- **Money** is coin, earned by trading, looting and jobs, and spent on goods, repairs, crew and wages
  (drafted, D-009).
- The first recipes are a bigger hold, better sails and a first weapon.

## 6. Ships

- About **six hull classes**, from sailboat to capital ship.
- Each has **slots** for weapons, sails, armour, holds and gadgets. Gear is crafted, bought, looted
  or salvaged, and can be swapped in port.
- Gadgets are recovered machinery: useful, and imperfectly understood.
- Bigger hulls are **built at a shipyard** from refined goods, or captured (§7).
- You command one ship at a time. Others belong to your captains (§9).

## 7. Meeting other boats

- Traders, patrols, pirates and faction fleets sail the same sea by the same rules.
- Hailing opens a choice: **trade, talk, demand, attack or leave**. They can hail you first.
- Boats show a rough strength before you commit. Early encounters are matched to your level;
  the outer rings are not so polite.

### Fights
- A fight moves to a **small hex map** built from the surrounding sea, including nearby islands,
  wind and current.
- Each turn a ship spends movement and one action. **Facing, range and wind** decide what can fire.
- Damage goes to **hull, sails or crew**, and each loss changes what the ship can do.
- Actions include firing, bracing, repairing, boarding and running for the map edge.
- Odds and expected damage are shown before you commit.
- Fights start one against one and grow to about three a side with captains.

### Afterwards
- **Sink** it for salvage, **loot** it and let it go, or **capture** it for yourself or a captain.
- Your choice changes how factions see you.
- **If you lose:** ship and cargo are gone. You wash up at your nearest port with a basic boat.
  Territory, stored goods and known recipes survive.

## 8. Territory

- Regions contain several islands. You claim islands one at a time, by agreement, by building an
  outpost on an empty one, or by force. Hold enough of a region and you control it, with a bonus.
- Every holding has **stability** from 0 to 100. It falls when the place is unsupplied, unvisited
  or undefended, and rises when it is looked after.
- Falling stability has stages, each announced: **grumbling → raids → open unrest → revolt.** A
  revolt loses the island.
- You shore a place up with supplies, visits, forts, garrisons and buildings.
- Rival attacks can take a holding outright if its defences fail.
- **Only game time counts.** Close the tab and the planet waits.

## 9. Captains

- From the middle of the game you hire captains and give them ships.
- Each follows a **standing order**: patrol a region, run a supply route, escort you, or raid.
- They have names, wages and habits. They can be sunk, bought off or promoted.

## 10. Rivals

- **Four factions** (*start value*) begin with territory and fleets. They expand, trade, fight
  each other, and take holdings that look weak, including yours.
- Each has an attitude to you, driven by what you do to them and their enemies.
- **Independent islands**, traders and pirates fill the gaps. Independent islands trade, repair ships
  and can be talked or forced into joining you. They arrive in M3, before the factions do.

Working names, all for Evan's edit:

| Working name | Who they are |
|---|---|
| The Bureau of Levels | Officials who measure the sea and insist it is not going down. Slow, armoured, well documented. |
| The Perpetual Salvage Company | Merchants who believe anything unattended is abandoned. Rich, and quick to hire guns. |
| The Unmoored | Rim captains who don't recognise land. Fast and fragile. |
| The Attendants | A devout order that listens to the machine and takes minutes. Strange gadgets. |

The world and its characters are original. No names, places or characters come from Discworld or
any other existing work.

## 11. Winning

- Controlling 16 of the 23 outer regions (*start value*) unseals the hub.
- The hub is a final contest against whoever else is still standing, and against the machine.
- Winning gives you the planet. You can keep playing.
- **Target length: 15 to 25 hours**, over many sittings.

## 12. Look and sound

- A **living nautical chart**: inked coastlines, contour lines, compass roses and annotations that
  move, with ancient technology showing through as light.
- All art is drawn in code. No sprite sheets.
- Sound arrives in M9: synthesised or openly licensed, with sources recorded.
- Text lives in plain content files. Claude drafts it, Evan edits it.

## 13. How it is built

Choices marked *drafted* in `DECISIONS.md` still need Evan's confirmation.

- **TypeScript, Vite, Vitest, Biome, pnpm**, matching the `interactive/` projects.
- **The simulation is separate from the screen.** `src/sim` takes a state and a list of commands
  and advances one fixed step. It has no access to the page, the clock or built-in randomness. That
  makes it testable, lets a bot play it at high speed, and keeps multiplayer possible later.
- **Canvas 2D** for the chart, **Preact** for menus.
- **Playwright with headless Chromium** checks the real page. This is an exception, granted by Evan
  for this repo only, to the global no-browser rule. It never touches Evan's own Chrome.
- **A balance bot** plays without a screen from M2 onward and reports how long each stage takes.
- **Saves** live in the browser, are versioned, and can be exported to a file and imported.
- No accounts, server, database, tracking or API keys.
- Target: 60 frames a second on a 2019-era laptop with a full disc.

### Not in scope
Multiplayer, phone controls, walking around on land, free-form ship design, and a Steam build. The
separate simulation keeps the first of these possible, and nothing else is being done for it now.

## 14. Interview log, 2026-12-26 (all chosen by Evan)

| Topic | Decision | Alternatives turned down |
|---|---|---|
| Players | Solo first, multiplayer-ready | Solo only; async with friends; live multiplayer |
| View | Top-down 2D | 3D chase camera; tilted low-poly; map and menus |
| Time | Real-time sea, turn-based fights | Real-time with pause throughout; no pause; fully turn-based |
| Platform | Web browser | Godot on desktop; web plus phone |
| Fights | Hex grid tactics | Simultaneous orders; lineup duel; cards |
| Planet | Disc, danger rising toward the rim, something ancient at the hub | Start at the rim; megastructure; round planet |
| Map | Generated from a seed, with set pieces | One handmade planet; fully generated |
| Losing a fight | Lose ship and cargo, keep the empire | Tow home; permadeath; difficulty settings |
| Taking areas | Sea regions made of island holdings | Single islands only; spreading influence |
| Losing areas | Supply, unrest and raids, with warnings | Raids only; decay timer |
| Away time | Only game time counts | Limited or full progress while away |
| Delegation | Forts first, hired captains later | Forts only; full fleet command |
| Rivals | A few factions that expand | Static factions; independents only |
| Ships | Hull classes with slots | One growing ship; free-form building |
| Ending | Most regions, then the hub; play on afterwards | Every region; several victory types; none |
| Tone | Wry and strange | Serious frontier; pulp adventure |
| Gathering | Anchor and work a site | Minigames; sail-over pickup; going ashore |
| Art | Living nautical chart | Flat shapes; pixel art |
| Length | 15 to 25 hours | 5 to 8; 40 or more |
| Spoils | Sink, loot or capture | Loot only; sink or spare |
| Visual checks | Headless browser allowed in this repo | Image files only; ask each time |
| Repo | Public on GitHub, protected `main` | Private; local only |
| Words | Claude drafts, Evan edits | Evan writes; Claude writes |
| Release | Once the core loop is fun (after M4) | From M1; only when finished |
