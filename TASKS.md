# TASKS — sea-farer

`[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked.

## How milestones work

Every milestone ends with something you can play that you couldn't play before. It closes when Evan
has played it and says so, not when the tests pass. Playtest notes become tasks in the same
milestone or a later one.

Each milestone is one branch and one PR (large ones split in two), with a fresh-context review
before merge. Evan merges. Work is linear unless a group is marked **[parallel]**.

| # | Milestone | What you can do at the end | Claude's build time | Your part |
|---|---|---|---|---|
| M0 | Keel | Nothing yet: repo, tools and automatic checks | 20 min | Merge |
| M1 | Cast Off | Sail a generated disc, and fall off it | 30 min | 15 min play |
| M2 | A Living | Gather, craft, and arm your skiff | 45 min | 30 min play |
| M3 | First Blood | Meet boats, trade, fight on hexes, board and take ships | 75 min | 45 min play |
| M4 | Planted Flag | Claim islands, hold them, lose them | 50 min | 1 to 2 h play, then **is it fun?** |
| M5 | Bigger Boats | Climb six hull classes, mount deck guns | 35 min | 1 h play |
| M6 | Other Powers | Compete with factions that expand | 60 min | 2 h play |
| M7 | Captains | Delegate patrols and supply runs | 45 min | 1 to 2 h play |
| M8 | Rim and Hub | Brave the rim, open the hub, win | 50 min | 2 h play |
| M9 | Full Campaign | Play start to finish, taught, balanced, with sound | 75 min | One full 15 to 25 h campaign |
| H | Home Waters *(side track)* | Get started without leaving home, zoom from deck to disc, see regions and settlements | 100 min | 45 min play |

Build times are estimates of Claude's own working time, including running the checks and one round of
review fixes: about 10 hours in total. They will be off for milestones where playtesting changes the
design. The calendar is set by the right-hand column. On 2026-12-26 Evan asked for M3 onward to be built
ahead of the playtests (D-015): each milestone is a branch on top of the last, with its own PR, and still
closes only when Evan has played it. M4 is still the point to stop and rethink if it isn't fun yet.

By 2026-12-28 Evan had merged every one of them into `main`, and Home Waters after them (PR 12). `main`
is the build to play: the worktrees under `.worktrees/` stop at their own milestones. A box below that
is still open is open because of what it says, not because its code is missing.

---

## M0 · Keel
*Done when* `pnpm check` passes locally and in CI on a protected `main`.
- [x] T-001 Interview; PRD, TASKS and DECISIONS drafted 2026-12-26
- [x] T-002 Public GitHub repo, standard branch protection
- [x] T-003 pnpm, Vite, strict TypeScript, Preact, Vitest, Biome, prek hooks
- [x] T-004 GitHub Actions: lint, typecheck, test, build; then the headless browser smoke test
- [x] T-005 Test that `src/sim` imports nothing from the page and never uses the clock or `Math.random`

## M1 · Cast Off
*Done when* a new game from a seed can be sailed from the home island to the rim and over it, then
saved, closed and resumed.
- [x] T-101 Seeded generator held in game state; fixed-step `step(state, commands)`; replay test
- [x] T-102 Disc generation: 24 regions in rings, about 120 islands that never overlap, a safe start
- [x] T-103 Wind and current fields
- [x] T-104 Sailing: steering, sail settings, speed by wind angle, land collision, anchor
- [x] T-105 Over the rim: ship lost, wash up at home
- [x] T-106 Chart renderer: coastlines, contours, region borders, rim, wind marks, boat and wake
- [x] T-107 Camera, zoom, whole-disc map; pause, 2× and 4×
- [x] T-108 HUD: heading, speed, wind, day, region; title screen with seed
- [x] T-109 Versioned saves: autosave, resume, export and import
- [x] T-110 Headless browser test: start, sail, pause, reload, resume; screenshots
- [x] T-112 Two-part review of PR #2: no high findings; mediums fixed (saves overwritten by an old
  tab or by accident, stuck rudder, menu pausing, blocked storage, absurd save files, wind untested)
- [x] T-111 Evan's playtest, 2026-12-26: too slow or empty, and the wind has to matter. Became T-209 to T-211

## M2 · A Living
*Done when* a new player can go from an empty hold to an armed sailboat, and the bot can too.
From the M1 playtest:
- [x] T-209 Wind that matters: fastest from behind, no sailing within 45° of it, stalling, rowing out
- [x] T-210 Boat and disc 1.4 times bigger and faster, about 215 islands; old saves scaled to match
- [x] T-211 Names that get stranger toward the rim
- [x] T-113 Orders given while paused are lost if you save and leave before resuming

New:
- [x] T-201 Goods, weights and hold limits; a full hold slows the boat
- [x] T-202 Resource sites on islands and at sea: gather at anchor, run down, recover
- [x] T-212 Pushing your luck: sites notice you, better finds, strange trades that help and hinder
- [x] T-213 Hull damage by speed, described in words; taking on water, patching, sinking
- [x] T-214 Crew as a headcount; provisions; hungry crews are slow
- [x] T-203 Home port: stores, workshop with one job at a time, repairs, hiring
- [x] T-204 Recipes and refining; bigger hold, better sails, muskets
- [x] T-205 Port, cargo and crafting screens
- [x] T-206 Discovery: islands and sites start unknown and get charted
- [x] T-207 Balance bot v1: plays without a screen, reports time to first weapon over many seeds
- [x] T-215 Chart soundings and surveyors' notes, so open water isn't bare
- [x] T-216 Warning when the rim's current beats anything the wind can do
- [x] T-217 Two-part review of PR #3. Fixed: the rim warning came too late to act on, one hit could sink
  a sound boat, waiting beside a site made it safe, saves accepted impossible states, and 39 broken
  rules that no test noticed. Not changed: a full hold slows speed and turning alike, as PRD §4 says
- [x] T-218 Review of those fixes: no high findings. Fixed: Space reopened the port after a mouse click,
  one free chance at the best finds, and slow boats lost by turning back instead of anchoring
- [ ] T-208 Evan's playtest and edit of island and goods text

## M3 · First Blood
*Done when* an armed skiff can hail, trade with, beat, take or lose to a boat of similar level.
- [x] T-301 Other boats: traders and pirates that sail by the player's rules; level matching
- [x] T-302 Hailing: trade, talk, demand, attack, leave; being hailed
- [x] T-303 Hex map built from the surrounding sea
- [x] T-304 Battle rules: movement, facing, wind, arcs, range; muskets shred sails and thin crews
- [x] T-305 Battle actions: fire, brace, repair, board, run
- [x] T-312 Hull, sails and crew damage in words, with bars, in and out of battle
- [x] T-313 Boarding, and commandeering anything you can beat; each hull needs enough hands to sail
- [x] T-314 The second hull class, the Cutter, so there is something bigger to take
- [x] T-306 Battle opponent, with tests on set positions
- [x] T-307 Battle screen: reachable hexes, arcs, odds, log
- [x] T-308 Outcomes: sink, loot, release; losing your ship and washing up
- [x] T-309 Bot fights thousands of battles: win rates by level and by who moves first
- [x] T-310 Coin, and independent islands with ports that trade and repair; washing up at the nearest
- [ ] T-311 Evan's playtest

## M4 · Planted Flag
*Done when* you can take a region, neglect it, watch it warn you, and lose it.
- [x] T-401 Claiming an island: agreement with independents, outpost on empty land, or force
- [x] T-402 Region control and bonuses
- [x] T-403 Supply use, stability, and what moves it
- [x] T-404 Stages: grumbling, raids, unrest, revolt; a warning at each
- [x] T-405 Forts, garrisons and buildings; resolving raids you aren't there for
- [x] T-406 Empire screen and map borders; notices that say what is wrong and what fixes it
- [x] T-407 Bot: how many holdings can one ship keep alive?
- [ ] T-408 Evan's playtest. **Decision: is the loop fun?** If not, fix it before M5
- [ ] T-409 First deploy to an evanappel.me address, on Evan's go-ahead

## M5 · Bigger Boats
*Done when* there is a reason to want each of six hulls. **[parallel]** T-502 to T-504.
- [x] T-501 Hull classes and slots; build a hull at a shipyard; refit in port
- [x] T-502 Deck guns, other weapons and armour
- [x] T-503 Sails, holds and crew quarters
- [x] T-504 Gadgets: recovered machinery with side effects
- [x] T-505 Keeping several ships: which to sail and what to do with the rest
- [x] T-506 Crew as people you hire and lose
- [ ] T-507 Bot: no hull or part that always wins (done, but bunks are close, and a brig has little use); Evan's playtest

## M6 · Other Powers
*Done when* the map changes in interesting ways without you.
- [x] T-601 Four factions with territory, stores and fleets
- [x] T-602 Faction decisions: expand, defend, trade, fight, prey on the weak
- [x] T-603 Attitudes, treaties, tribute and war
- [x] T-604 Prices that differ by port and respond to events
- [x] T-605 Attacks on your holdings, with time to respond
- [x] T-606 Bot: whole-planet runs; no faction always wins and none always collapses
- [x] T-607 Measure frame time with a full sea; over 8 ms reopens D-004 (Canvas 2D)
- [ ] T-608 Evan's playtest and edit of faction voices

## M7 · Captains
*Done when* a ten-island empire runs without you carrying every crate.
- [x] T-701 Hire, name, pay and dismiss captains; give them ships
- [x] T-702 Standing orders: patrol, supply route, escort, raid
- [x] T-703 Captains in battles: up to three a side
- [x] T-704 Habits, loyalty, being bought off
- [ ] T-705 Two reviews of the rules above; captain and route screens; Evan's playtest

## M8 · Rim and Hub
*Done when* the game can be won. **[parallel]** T-801 to T-803.
- [x] T-800 Regions that look after themselves, so that an empire can be big enough to win
- [x] T-801 Rim hazards, rim riches, ships that can work the edge
- [x] T-802 Hand-designed landmarks and continents placed into generated planets
- [x] T-803 Sea creatures and leftover machinery
- [x] T-804 Unsealing the hub; the final contest
- [ ] T-805 Victory, epilogue, playing on; Evan's playtest. Built. Open until Evan has played it. The bot has now got from a skiff to the epilogue (T-906)

## M9 · Full Campaign
*Done when* Evan has finished a campaign and would hand it to a friend. **[parallel]** T-901 to T-904.
- [x] T-901 Teaching the game as you play; a help screen
- [x] T-902 Events and encounters, enough for 20 hours
- [x] T-903 Sound and music
- [x] T-904 Accessibility: remappable keys, colour-safe borders, reduced motion, text size
- [x] T-905 Several save slots
- [ ] T-906 Balance: bot campaigns across many seeds land at 15 to 25 hours of play. Measured, and not met: 2 of 10 planets were won in that time, at 20 and 24 hours (D-054). Open until Evan decides whether that is enough
- [x] T-907 Speed: 60 frames a second with a full late-game disc
- [ ] T-908 Evan's full campaign; fixes; launch and a card on evanappel.me

## H · Home Waters *(side track)*
*Done when* a new player can arm the skiff without leaving home, tell one region from another at a
glance, zoom from the deck to the whole disc, and watch home grow from a landing into a great port.

Asked for by Evan on 2026-12-27 (PRD §16; D-060 to D-070). It was not part of the milestone stack: its
own branch off `main`, `home-waters`, merged as PR 12 on 2026-12-28 after M8 and M9. It closes when Evan
has played it. T-906 was measured before it merged, and it changes what the balance bot measures
(T-H09). Evan's words for the two ends of the zoom, 2026-12-28: the **world** view is the whole disc
(the chart, M) and the **local** view is the sea around the ship. The three strands below (zoom,
resources, harbour) don't depend on each other. Inside them, **[parallel]** T-H11 to T-H13.

- [x] T-H01 Interview; PRD §16, tasks and decisions drafted 2026-12-27

Zoom:
- [x] T-H02 One zoom from the deck to the whole disc: wheel toward the pointer, + and −, two buttons on
  screen; M as a shortcut to the whole disc and back (D-060)
- [x] T-H03 Drag to look around when zoomed out; a key and a button that bring the view back to the
  ship; the view follows the ship again close in
- [~] T-H04 What is drawn at each zoom: names, soundings, sites and illustrations come and go by zoom;
  frame time measured across the whole range against T-607's 8 ms. Done: the legend is up whenever
  the chart is of regions (`VIEW.zoom.regions`), not only at the whole disc. Owed: frame time on a
  quiet machine in a real browser. In headless software Chromium under load the whole chart took 9
  to 14 ms, of which site drawings 0.7 to 2.3 and theme scatter 0.5 to 1.2; the counts in
  `THEME_ART` are the lever if it is over

Resources:
- [x] T-H05 Region themes in the generator: about six, one to each outer region, by seed and ring;
  theme and ring together decide which sites are likely (D-062)
- [x] T-H06 One to four sites an island, by its size, spaced along the coast (D-061)
- [x] T-H07 Home's sites: timber, fibre, ore, a garden and a shoal offshore; no unease and no strange
  trades; smaller stock. The rule that put the basics on the four nearest islands goes
- [x] T-H08 Save version up by one: 10, since M8 took 8 and M9 took 9 (D-070); a migration that gives an
  old planet its themes, its extra sites and home's sites, the same every time for the same save;
  fixture and tests
- [ ] T-H09 Bots: time to first weapon with home's sites (T-207's measure); whether anything still
  draws a player out in the first hour; what holdings make now their islands have more sites
  (`SUPPLY.makes`); port prices. Retune stock and recovery from what they report. Sites are kept 400
  apart, so about 140 of a planet's 215 islands still have one: if islands feel thin in play, let
  sites sit closer (`SITES.apart`) and accept that a ship can be beside two

Illustrations:
- [x] T-H10 A drawing kit in `src/render`: inked shapes with a wash, placed by a fixed scatter for each
  island so nothing moves between frames or saves; theme colours in `src/content` (D-063)
- [x] T-H11 Site drawings: timber, reed beds, ore face and garden on land; shoal and wreck at sea (lit
  water has its light already). Drawn only once the site is known
- [x] T-H12 Theme drawings and washes for the six themes. Nothing drawn on an island nobody has seen
- [x] T-H13 Buildings drawn on the islands you hold: storehouse, fort, workshop, harbour, shipyard,
  meeting hall, and one half built

Harbour:
- [x] T-H14 Home's five levels in the rules: costs and days in `src/content`, an order to improve,
  saved with the game (D-064)
- [x] T-H15 What the levels bring: richer home sites at each; a market at home by a free port's rules;
  the big hulls built at home (D-065)
- [!] T-H22 A second and third workshop bench. Waits for the workshop's list of jobs (T-508) to reach
  `main`: benches are jobs running side by side, and that branch changes how jobs are kept. Until
  then the Port's and Great Port's descriptions promise no bench (the Port's says it is on order);
  put the benches back in those two lines and in "what it brings" when this lands
- [x] T-H16 Home drawn at its level on the chart
- [x] T-H17 The harbour screen's picture: a larger drawing at the top, for home and for islands you
  hold, that changes with level and buildings; the button to improve, with what it costs and adds
- [ ] T-H18 Words for Evan's edit: level names and descriptions, theme names

Closing:
- [~] T-H19 Headless browser checks and screenshots: the zoom range, dragging, an island of each theme,
  home at each level; narrow screens and big text, as the other screens are checked. Done: all of the
  first four (`e2e/zoom`, `themes`, `illustrations`, `home-harbour`), home at 1024 by 700, and the
  toolbar with its zoom buttons at 200% text. Owed: the harbour screen and its picture at 200% text
  and on a screen shorter than 700
- [x] T-H20 Review in which the reviewer breaks each new rule on purpose in a copy; fixes. Two reviewers,
  rules and page: no high finding, six medium, 228 breaks of which 35 went unnoticed; fixed and tested
  (D-069). Left: a home site's first size is worked back from its level, not saved, so retuning a
  level's `sites` number needs a migration; the theme scatter's cost against 8 ms (with T-H04)
- [x] T-H23 Joined to M8 and M9 once they had merged first (D-070); two reviews of the join, 63 breaks,
  no high finding; a moved zoom key that still zoomed from its old place, fixed
- [ ] T-H24 Left by the reviews, all low. A coast site added to a version 8 or 9 save can lie inside a
  relic's clear water (351 apart at the closest, against 450). On Nordic keyboards the key marked +
  zooms out, because zoom goes by where a key is before what it types: Evan's call. A save written by
  the `home-waters` branch before the join is refused. `berth.ts`'s second pass doesn't prefer the
  downwind lean. `VIEW.zoom.free` (0.5) is under `THEME_ART.fine` (0.6). `SLACK` is inline in
  `faults.ts`. Home Waters' drawings are redrawn every frame and not kept in M9's layers (with T-H04)
- [ ] T-H21 Evan's playtest. On 2026-12-28 he played the M9 worktree, which has none of this in it, and
  saw one site near home and bare islands; `BLOCKED.md` sent him there, and now points at `main`

## V · Voice *(side track)*
*Done when* Evan reads the game's words and hears himself on a bad day, and the Bureau still sounds
like the Bureau.

Asked for by Evan on 2026-12-27 (PRD §12 and §16; D-066). Evan read the sample the same day and said
to go with it. Built on the `home-waters` branch with side track H, because the crew's names for
places are saved with the planet (T-H08).

- [x] T-V01 Interview, 2026-12-27; PRD, decisions and the rule in `CLAUDE.md`
- [x] T-V02 Sample: the site lines in `src/content/sites.ts`. Evan, 2026-12-27: "let's go with that"
- [x] T-V03 Two names for a place: the official one on the chart, and the crew's for the log and for
  what people say. Crude names outright for ships, captains and pirates (done). Old saves get the
  crew's names by a migration
- [x] T-V04 The disc's own writers, songs and sayings in one list, `src/content/canon.ts`, so references
  repeat. Working names for Evan's edit
- [x] T-V05 Go through every content file by who is speaking: crew, captains, pirates and the log in
  the crew's voice; officials, notices and the machine left deadpan; buttons, keys and warnings plain,
  fact first. Browser tests that match on words follow
- [x] T-V08 The opening hint still sends the player to "the islands around home" for the basics.
  Rewrite it once home has them (T-H07)
- [ ] T-V06 Bring over what other branches wrote in the old tone (M8's tales, rim and hub; Home Waters)
- [ ] T-V07 Evan's edit. This takes the place of the edits of words left open in T-208, T-608 and T-705

