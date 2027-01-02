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
| M9 | Full Campaign | Play start to finish, taught, balanced, with sound | 75 min | One full campaign, 40 to 60 h (L1) |
| H | Home Waters *(side track)* | Get started without leaving home, zoom from deck to disc, see regions and settlements | 100 min | 45 min play |
| W | Workshop *(side track)* | Line up work in one queue, sized by your level; build boats and improve home from the same screen | 150 min | 45 min play |
| M10 | One Planet | Play the one planet everybody plays, held to your home cluster by deep water | 90 min | Pick the planet; 1 h play |
| M11 | Weather and Engines | Start under sail, steam or solar, and watch the sky | 120 min | 1 to 2 h play |
| M12 | Experience | Level up, yourself and your crews, into bigger hulls and better power | 75 min | 1 to 2 h play |
| L | Look *(side track)* | See hills, better boats and old paper | 90 min | 20 min look |
| S | Small things *(side track)* | Know your version, store the hold with one key, sail without judder, share a trailer | 60 min | 10 min |

Build times are estimates of Claude's own working time, including running the checks and one round of
review fixes: about 10 hours in total. They will be off for milestones where playtesting changes the
design. The calendar is set by the right-hand column. On 2026-12-26 Evan asked for M3 onward to be built
ahead of the playtests (D-015): each milestone is a branch on top of the last, with its own PR, and still
closes only when Evan has played it. M4 is still the point to stop and rethink if it isn't fun yet.

By 2026-12-28 Evan had merged M1 to M9 and Home Waters (PR 12) into `main`. Play the current
Reasonable Sea build in `.worktrees/backlog`. The 2026-12-30 audit separates completed work
from open playtests, decisions and fixes. Lettered items record the completed parts of a task
whose original number still tracks the work left.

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
- [ ] T-208 Evan's playtest. The island and goods text edit is tracked in T-V07.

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
- [x] T-507a Check hulls and parts with the bot. None always wins. Bunks come close and the
  brig has little use (`ed05a9c`, D-039).
- [ ] T-507 Evan's playtest of hulls and fittings

## M6 · Other Powers
*Done when* the map changes in interesting ways without you.
- [x] T-601 Four factions with territory, stores and fleets
- [x] T-602 Faction decisions: expand, defend, trade, fight, prey on the weak
- [x] T-603 Attitudes, treaties, tribute and war
- [x] T-604 Prices that differ by port and respond to events
- [x] T-605 Attacks on your holdings, with time to respond
- [x] T-606 Bot: whole-planet runs; no faction always wins and none always collapses
- [x] T-607 Measure frame time with a full sea; over 8 ms reopens D-004 (Canvas 2D)
- [ ] T-608 Evan's playtest. The faction voice edit is tracked in T-V07.

## M7 · Captains
*Done when* a ten-island empire runs without you carrying every crate.
- [x] T-701 Hire, name, pay and dismiss captains; give them ships
- [x] T-702 Standing orders: patrol, supply route, escort, raid
- [x] T-703 Captains in battles: up to three a side
- [x] T-704 Habits, loyalty, being bought off
- [x] T-705a Build the captain and route screens and fix the screen review findings
  (`88f67c9`, `e81cb86`, `e2e/captains.spec.ts`).
- [x] T-705b First review of the captain rules and fixes (`a81e05a`, D-045)
- [ ] T-705 Verify or complete the second rules review. Evan's playtest is still due.

## M8 · Rim and Hub
*Done when* the game can be won. **[parallel]** T-801 to T-803.
- [x] T-800 Regions that look after themselves, so that an empire can be big enough to win
- [x] T-801 Rim hazards, rim riches, ships that can work the edge
- [x] T-802 Hand-designed landmarks and continents placed into generated planets
- [x] T-803 Sea creatures and leftover machinery
- [x] T-804 Unsealing the hub; the final contest
- [x] T-805a Victory, epilogue and playing on (`e2e/hub-pages.spec.ts`, D-047).
  The bot reached the epilogue from a skiff (T-906a).
- [ ] T-805 Evan's playtest of the rim, hub and ending

## M9 · Full Campaign
*Done when* Evan has finished a campaign and would hand it to a friend. **[parallel]** T-901 to T-904.
- [x] T-901 Teaching the game as you play; a help screen
- [x] T-902 Events and encounters, enough for 20 hours
- [x] T-903 Sound and music
- [x] T-904 Accessibility: remappable keys, colour-safe borders, reduced motion, text size
- [x] T-905 Several save slots
- [x] T-906a Measure campaign length. The bot won on 2 of 10 planets in 20 and 24 hours
  (D-054). In six runs on the shared planet on 2026-12-29, three held six regions after
  12.8, 15.1 and 15.9 hours. None held the twelve needed for the hub by day 300, about
  20 hours (`6de52b6`).
- [ ] T-906 Meet the 40 to 60 hour campaign target (L1) across many seeds. Evan to decide
  whether the measured results are enough (`BLOCKED.md`).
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
- [x] T-H04a Show names, soundings, sites and illustrations by zoom. Show the legend
  whenever the chart shows regions (`VIEW.zoom.regions`, `e2e/zoom.spec.ts`).
- [x] T-H04b Measure frame time across zooms in headless Chromium (T-L04). Under load
  the whole chart took 9 to 14 ms, including 0.7 to 2.3 for sites and 0.5 to 1.2 for theme
  scatter. The later measurement was 9.2 ms (`0b7523a`).
- [ ] T-H04 Measure across zooms on a quiet machine in a real browser against T-607's
  8 ms. Revisit the counts in `THEME_ART` if it is over.

Resources:
- [x] T-H05 Region themes in the generator: about six, one to each outer region, by seed and ring;
  theme and ring together decide which sites are likely (D-062)
- [x] T-H06 One to four sites an island, by its size, spaced along the coast (D-061)
- [x] T-H07 Home's sites: timber, fibre, ore, a garden and a shoal offshore; no unease and no strange
  trades; smaller stock. The rule that put the basics on the four nearest islands goes
- [x] T-H08 Save version up by one: 10, since M8 took 8 and M9 took 9 (D-070); a migration that gives an
  old planet its themes, its extra sites and home's sites, the same every time for the same save;
  fixture and tests
- [x] T-H09a Measure the opening by bot on the shared planet (2026-12-29, `6de52b6`).
  The first weapon took 14 to 19 minutes under sail and 11 to 14 with an engine. A cutter
  took 22 to 29 minutes. The bot had a sloop by the second hour and earned 30 to 60 coin
  a day mostly from sales in hours 1 to 5. Only rumours drew it out of the home cluster
  in the first hour.
- [ ] T-H09 Measure what holdings make with more sites (`SUPPLY.makes`) and check port
  prices. Retune stock and recovery after Evan's first-hour decision (T-1010). At 400
  apart, about 140 of 215 islands still had only one site. If islands feel thin in play,
  reduce `SITES.apart` and accept that a ship can be beside two.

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
- [x] T-H22 A second and third workshop bench: home's queue works on as many items at once as its
  level has benches (two at the Port, three at the Great Port), and those two descriptions and "what
  it brings" promise them again. Done with the workshop's queue (T-W04), 2026-12-28
- [x] T-H16 Home drawn at its level on the chart
- [x] T-H17 The harbour screen's picture: a larger drawing at the top, for home and for islands you
  hold, that changes with level and buildings; the button to improve, with what it costs and adds
- [x] T-H18a Draft level names and descriptions and theme names in `src/content/harbour.ts`
  and `src/content/themes.ts`.
- [ ] T-H18 Evan's edit of the harbour and theme wording

Closing:
- [x] T-H19 Headless checks and screenshots of zoom, dragging, each island theme and home at
  each level (`e2e/zoom`, `themes`, `illustrations`, `home-harbour`). The harbour checks
  now picture every page at 200% text and at 640 by 360 (`e2e/fleet.spec.ts` and
  `e2e/harbour.ts`). The workshop also runs at 800 by 600 with 200% text.
- [x] T-H20 Review in which the reviewer breaks each new rule on purpose in a copy; fixes. Two reviewers,
  rules and page: no high finding, six medium, 228 breaks of which 35 went unnoticed; fixed and tested
  (D-069). Left: a home site's first size is worked back from its level, not saved, so retuning a
  level's `sites` number needs a migration; the theme scatter's cost against 8 ms (with T-H04)
- [x] T-H23 Joined to M8 and M9 once they had merged first (D-070); two reviews of the join, 63 breaks,
  no high finding; a moved zoom key that still zoomed from its old place, fixed
- [x] T-H24a Prefer the downwind side on the second berth search (`71d08a1` and
  `test/sim/berth.test.ts`).
- [x] T-H24b Measure redrawing the Home Waters illustrations. In software Chromium they
  took 2.2 ms of a 7.9 ms frame. Kept the redraw to avoid stale pictures (`420b5f2`).
- [ ] T-H24 Left by the reviews, all low. A coast site added to a version 8 or 9 save can lie inside a
  relic's clear water (351 apart at the closest, against 450). On Nordic keyboards the key marked +
  zooms out, because zoom goes by where a key is before what it types: Evan's call. A save written by
  the `home-waters` branch before the join is refused. `VIEW.zoom.free` (0.5) is under `THEME_ART.fine` (0.6). `SLACK` is inline in
  `faults.ts`.
- [ ] T-H21 Evan's playtest. On 2026-12-28 he played the M9 worktree, which has none of this in it, and
  saw one site near home and bare islands; `BLOCKED.md` sent him there, and now points at `main`

## W · Workshop *(side track)*
*Done when* Evan can come home, line up a day's work in one go, and find it done when he is back.
Version 0.11.0.

Asked for by Evan on 2026-12-28 (PRD §5, §6 and §17; D-078 to D-080). It takes the place of the queue
drafted on 2026-12-27 in `.worktrees/queue` (T-508 and T-509 there), which was never committed and is
six milestones behind `main`; that folder is left as it is. Built before M10, at Evan's word.

- [x] T-W01 Interview; PRD, tasks and decisions, 2026-12-28
- [x] T-W02 The player's experience and level: what earns it (miles, finds, goods gathered and sold,
  work finished, fights won, islands and regions taken), the levels, all in `src/content`; saved (save
  version up, old games start from what they have done); a level and its bar on the HUD, a card and a
  sound at each new level
  *The rules, the save, a line in the log and a sound at each level are done (2026-12-28). With the
  screen (T-W06, 2026-12-28): the level and a bar to the next on the HUD, and a card at each new
  level that says the queue's new room and what the level opens. The log keeps its line as well, and
  time waits for the card.*
- [x] T-W03 The queue in the rules, at home and at each island of yours with a workshop: many of a
  recipe; goods taken when queued; made in order, one at a time; moved, or taken off for all it cost,
  until started; room by the player's level and space by what the item is. Old saves' jobs in hand
  carry over
- [x] T-W04 Boats and home's improvements on the same queue, at their own costs and days; a hull or a
  level in hand in an old save carries over. Benches from home's later levels work two or three at
  once (this is T-H22), and the two level descriptions promise them again
- [x] T-W05 A level for every recipe, hull and improvement; what is listed is the player's level and
  the next, the next shown locked. Checked by bot: nothing affordable waits long on a level
  *The rules are done (2026-12-28): the levels, the refusal, and `offerHere`, which lists what can be
  made and what comes next, by kind. The screen (T-W06, 2026-12-28) lists the player's level, then
  the next level's with "Needs level N" in place of a button, and nothing above that. The check by
  bot is T-W09's.*
- [x] T-W06 The screen: stores on top, recipes on the left under tabs (by kind, then Boats, then Home),
  the queue on the right with move and take off; by keyboard as well; at 1024 by 700 and at 200%
  text. The Stores, Shipyard and Home pages go; Ship, Crew and Market stay
  *Done 2026-12-28. Ships laid up are a section of the Ship page. An island of yours has the same
  page where it has a workshop or a harbour, without Home's tab. Not yet looked at by Evan.*
- [x] T-W07 Everything that read the one job: captains' supply runs, the bots, news, lessons, the
  islands screen
- [x] T-W08 Test games (D-080): a mark on the game, topped up after every order, a save of their own,
  offered by the dev server and by `?test`. Its own PR
  *Built 2026-12-29 on branch `test-games`, with save version 12. To try one: `pnpm dev`, or any copy
  of the game with `?test` on its address, then "Begin a test game" on the title page. The menu of a
  test game has "Go up to level N". A label at the top edge says "Test game" over every screen of
  one: the sea, a fight, a page and the menu. Reviewed with 51 rules broken on
  purpose: no way found for a real game to gain the mark or lose its save; the lows fixed. Choices
  made in building it are listed in the PR for Evan to confirm. Not yet looked at by Evan.*
- [x] T-W09 Bots: the pace to a first weapon and a first cutter with the queue and the levels; review
  with rules broken on purpose, rules and page; fixes. *Bots, six seeds over 80 days: first weapon and
  first cutter on the same days as before, first sloop within a few days either way, no order refused,
  nothing held up by a level. Levels run well ahead of what a bot can afford (a question for Evan in
  `BLOCKED.md`). Rules review (89 breaks, 18 unnoticed): one high, a version 10 save opening with a
  hull or a level that never finishes, fixed with both of the reviewer's saves kept as fixtures; the
  rest fixed or tested, save T-W11. Page review (54 breaks, 8 unnoticed): no high; a stale "abandon?"
  question, 38 tab stops of stores and a cramped first screen fixed, with the lows. Left as built: a
  level card showing at a reload does not come back; reordering is one place at a time, by buttons;
  a long queue scrolls the recipes away; an island with a harbour and no workshop still calls the
  page Workshop; the regional office's Build is under the Home tab and not on the queue. 2026-12-29*
- [ ] T-W11 Experience from selling can be bought: sell and buy back at a market, level 1 to 7 for
  2,600 coin in no time (review of the rules, medium). Waits for Evan's answer in `BLOCKED.md`
- [ ] T-W10 Evan's playtest

## M10 · One Planet
*Done when* every new game is on the same planet, picked by Evan, and a skiff can't leave its home
cluster. Version: the next minor when it merges.

Asked for by Evan on 2026-12-28 (PRD §3 and §17; D-071, D-075). Deep water comes before the planet is
picked, because it changes what a planet is. T-906's balance and T-H09 are measured again on the one
planet once it is frozen.

- [x] T-1001 Interview; PRD, tasks and decisions, 2026-12-28
- [x] T-1002 Depths in the generator: islands in clusters, shallows round each, deeper water between
  them, open ocean toward the rim; home's cluster has what a first hour needs. Saved with the planet;
  save version up, and a migration that gives an old planet its depths
  Built 2026-12-29 (D-096): worked out from the land, so nothing new is saved.
  Since the review (T-1009), a game begun before it keeps the sea it had
- [x] T-1003 Deep water in the rules: a boat too small is slowed and its hull wears while it stays, by
  band and hull, numbers in `src/content`. Other boats and captains keep to water they can sail
- [x] T-1004 Deep water on the local and world views: drawn darker by band, a warning on nearing it,
  and a lesson the first time
  Built 2026-12-29 (D-099)
- [x] T-1005 Six candidate planets for Evan on the world view, with what the bot makes of each (hours
  to a first cutter, to leaving home's cluster, to the hub)
- [x] T-1006 Evan picks one (`BLOCKED.md` when T-1005 is done). Left to Claude for now: "Just
  choose a planet when you get to that part". Brim Adjacent Again (D-100)
- [x] T-1007 Freeze it: the planet kept as data in the repo, every new game starts on it with luck of
  its own, the "Planet name" box goes from the title screen; saves of other planets still open.
  Tests and bots keep the generator
  Built 2026-12-29 (D-101). `pnpm freeze "<name>"` writes the planet again from another name
- [x] T-1008 A way to add a story place by hand, and one placed to prove it. The story itself is a
  later interview
  Built 2026-12-29: `src/content/story-places.ts` says how. The one placed is a bench beside home
- [x] T-1009 Bots on the frozen planet (with T-906 and T-H09); review with rules broken on purpose;
  fixes
  Done 2026-12-29. The review broke 98 rules and found one high fault, old games stranded by the new
  deep water; fixed, with the rest. What the bots found is under T-906 and T-H09
- [ ] T-1010 Evan's playtest

## M11 · Weather and Engines
*Done when* a new player picks sail, steam or solar, and each of the three has a bad day that the
other two don't. Version: the next minor when it merges. **[parallel]** T-1102 to T-1104 once T-1101 is in.

Asked for by Evan on 2026-12-28 (PRD §4, §6 and §17; D-072 to D-074).

- [x] T-1101 Power as a fitting on any hull, in the rules and in saves (save version up, old ships
  are sail); the choice of skiff at the start of a game; refitting at a shipyard
- [x] T-1102 Steam: coal as a new good, at bare-rock sites and in ports; timber burns at half the
  distance; a fuel gauge; out of fuel she drifts and the crew rows
- [x] T-1103 Solar: sunlight by place and hour, a battery that charges and runs down, a gauge
- [x] T-1104 Weather systems: cloud and storms of three strengths that are born, move with the wind and
  die; the same for the same luck; kept in the save
- [x] T-1105 What weather does, by power (the table in PRD §4): ripped sails, a stopped solar boat,
  slower and thirstier engines, hull damage in the strongest; anchoring weathers all of it
- [x] T-1106 Seeing it coming: cloud and storms drawn on the local and world views with their heading,
  a warning with time to act, and lessons
- [x] T-1107 Wait it out: offered at anchor in weather; the clock runs on until it passes, and stops for
  a boat alongside, a raid or low food
  T-1104, T-1105 and T-1107 built 2026-12-29 (D-094). A storm about every other day; none sank a ship
  in the trials. T-1101 to T-1103, T-1108 and T-1109 built the same day (D-097)
- [x] T-1108 Other boats, captains and fights under weather (*drafted*: the same rules; a fight in a
  storm is fought with what the storm leaves)
- [x] T-1109 Diesel and oil; nuclear and its part from a relic or the hub. Gated by level once M12 is in
- [x] T-1110 Bots: each of the three starts reaches a first weapon and a first cutter in about the same
  time; what a storm costs; review with rules broken on purpose; fixes
  Done 2026-12-29. The review broke 106 rules and found 13 faults: one high, a storm waited out on a
  holed hull sank the ship in ten seconds unannounced. All fixed
- [ ] T-1111 Evan's playtest

## M12 · Experience
*Done when* a level is something the player wants and a seasoned crew is something they would hate
to lose. Version: the next minor when it merges.

Asked for by Evan on 2026-12-28 (PRD §6 and §17; D-076).

- [x] T-1201 Built ahead as T-W02 (D-079). Left for here: experience from storms weathered, and
  retuning what earns it once deep water and weather are in
  Not retuned: a table that keeps every level within ten minutes of its money also brings levels
  sooner, and Evan is asked whether they come too soon as it is (T-W09)
- [x] T-1202 Levels gate power (hulls are gated from T-W05), on top of price and yard; the gate shown wherever a hull or
  an engine is offered. With deep water this is the ladder out of home's cluster: check it by bot
- [x] T-1203 Levels raise how many captains can be hired and islands held comfortably
- [x] T-1204 Perks: one of two at each level. A first list for Evan's edit
- [x] T-1205 Each ship's crew: experience from what the ship does, what a seasoned crew does better
  under way and in a fight, lost with the ship; captains' ships too
- [x] T-1206 On screen: a level and its bar on the HUD, a page for perks, the crew's standing on the
  ship card, a card and a sound at each level
- [x] T-1207 Bots: levels against hours played, so no hull waits on a level for long once it can be
  afforded; review with rules broken on purpose; fixes
  Built 2026-12-29 (D-098). The review broke 100 rules and found one high
  fault, a seasoned crew lost with no warning on taking a ship; fixed, with the rest
- [ ] T-1208 Evan's playtest

## L · Look *(side track)*
*Done when* an island looks like land, a boat looks like its kind, and a menu looks like it has been
to sea. Asked for by Evan on 2026-12-28 (PRD §12 and §17). **[parallel]** T-L01 to T-L03.

- [x] T-L01 Contours as hills: a height for each island with peaks, ridges and valleys, fixed with the
  planet; lines closer where it is steep; every fifth line heavier; a spot height; hachures on the
  steep side; a hand-drawn wobble. Site and theme drawings sit on the ground they are given
  Built 2026-12-28 (D-090). Contours run under a theme's trees; the frame time waits for T-L04
- [x] T-L02 Boats: an outline and a deck for each hull, sails that set to the wind, damage, cargo and
  guns shown; funnel and smoke, panels and a reactor when M11 brings them
  Built 2026-12-28 (D-092), with the five kinds of power drawn ahead of M11. At the closest zoom boats
  cost about two and a half times what they did: T-L04
- [x] T-L03 Old paper on menus, cards and the HUD: singed edges, water stains, foxing, made in code;
  contrast and 200% text checked as they are now; nothing that moves when motion is off
  Built 2026-12-28 (D-091). Tried in Chromium only; how long it takes to draw at the start waits for
  T-L04
- [x] T-L04 Frame time with all three against 8 ms (with T-H04); browser checks and pictures
  Paper, measured 2026-12-29: no cost to the player. A change of tab takes as long with it as without.
  Only PNG screenshots got slower, so `fleet.spec.ts` saves its pictures as JPEG
  Boats at the closest zoom, still to settle: 7.7 ms for twelve, against 3.1 ms
  Measured 2026-12-29 at 1280x720 in headless Chromium, which draws without a graphics card, so a real
  screen should do better. Middle frame before and after, in ms: usual zoom 4.1 to 4.6, twelve boats
  close in 4.8 to 5.2, farthest local 4.3 to 4.7, world view 10.4 to 9.2, a strong storm 5.9. The world
  view was over 8 before and still is
  The review of the look, 2026-12-29, broke 51 rules and found one high fault, sea and land left black
  after a graphics reset; fixed, with the rest. Zooming by wheel still has its worst frames at 30 to 37
  ms without a graphics card, down from 40 to 56, by making the chart's kept pictures only once it has
  held still for four frames. Left, low: smoke shortens at once when an engine stops
- [x] T-L05a Recut the trailer on the shared planet, 2026-12-29 (`fa455db`, `829f5a4`).
  Its 11 scenes run 73 seconds and include a two-sided fight and a fully fitted frigate.
- [ ] T-L05 Evan to review the hills, boats, paper and trailer. Make the changes he requests.
  Watch a new cut before sharing it. The recording catches listed swear words but misses innuendo.

## S · Small things *(side track)*
Asked for by Evan on 2026-12-28. Each is its own small PR.

- [x] T-S01 Semver (D-077): 0.10.0 in `package.json`, on the title screen and in the menu, written
  into each save; the rule in PRD §13. PR 15; reviewed with 23 breaks, nothing above low. The save
  version didn't move: the build's number sits beside the game, not in it
- [x] T-S02 A trailer: about a minute of the game played in headless Chromium, 1280 by 720, silent,
  with captions. First cut made 2026-12-28 (65 seconds, nine scenes); `pnpm trailer` makes it again
  (PR 16). Made again when the look changes (T-L05). Watch all of a new cut before sharing it: only
  hidden notices and the choice of planet keep the crew's swearing off the screen
- [x] T-S03 The sea judders under sail. Find out why and fix it. Suspect: since M9 the chart is slid by
  whole pixels so that its kept pictures line up (D-053), which steps the sea at low speed while the
  ship moves smoothly. That was it. Fixed 2026-12-28 (D-093); `scripts/judder.mjs` measures it
- [x] T-S04 One key (*drafted*: Q) that stores the whole hold, provisions and fuel apart, within reach
  of home or of an island of yours with a storehouse; in the key list and the lessons. Built
  2026-12-28, on Q
- [x] T-S05 Mark the islands with something to do, and those where it is done (D-195). By the name on the chart
  and on the island's card, with both marks in the key
- [x] T-S06 Greenwood's red string as yarn: sagging from pin to pin, over the photos, with its shadow on the
  board below (D-195)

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
- [x] T-V06 Bring over what other branches wrote in the old tone (M8's tales, rim and hub; Home Waters)
- [x] T-V09 A pass for sense. Evan, 2026-12-28, of the event card "The mail": he likes it, "but the
  text is incomprehensible." Every card, tale and offer has to be followable on one reading: what
  has happened, who did it, and what each choice does. Start with the 50 event cards, then tales and
  the hub's pages. The voice stays; the riddles go
  Done 2026-12-28, all 50 cards, the landmarks, the hub, trades and captains' offers. Lines came out
  about 15% longer. Still Evan's to edit (T-V07)
- [x] T-V10 A double click on a captain's offer no longer pays for the next one too, found while
  rewording it
- [ ] T-V07 Evan's edit. This takes the place of the edits of words left open in T-208, T-608 and T-705


## R · The Reasonable Sea
Evan's playtest, 2026-12-30. Work on the home cluster first. Use the existing shipyard,
stores and captain orders. Keep other regions and later story work out of this pass.

- [x] T-R01 Record the new requirements in PRD §§4–9 and §12. Check what the existing
  supply run does. It chooses shortages itself on both legs (T-702).
- [x] T-R02 Choose the first drive free at home. Buy a skiff and change ships, or pay for a refit.
- [x] T-R03 Put a known, workable coal seam on home from the first day.
- [x] T-R04 Give steam its own fuel hold. Count only excess coal and timber against cargo.
- [x] T-R05 Show speed in knots and on a gauge beside the compass.
- [x] T-R06 Half ahead around islands and to hail. Earn the full-ahead hail at level 3.
- [x] T-R07 Show details on hover for charted islands, sites, vessels and weather.
- [x] T-R08 Limit stores at home too. Buy additional warehouses and show each stock against capacity.
- [x] T-R09 Build collectors at local sites. Stop at capacity and resume after collection.
- [x] T-R10 Show stores on the island card and mark fullness on the chart.
- [x] T-R11 Give a crewed boat a repeating cargo order, one resource each way at first,
  an optional return load and more choices at later levels.
- [x] T-R12 Let exposed NPCs founder in storms. Identify fresh wrecks and remove them on expiry.
- [x] T-R13 Verify old saves, new saves, replay, the HUD and the complete trip in local checks.
  Checked 2026-12-30. The full run during development flagged five failures across four files.
  All four passed in the final 22-file run (884 checks). Headless checks covered the home
  controls, chart, warehouse, collector, ship purchase and cargo orders. Balance in D-103–106.
- [ ] T-R14 Evan plays the Reasonable Sea and confirms the rules and balance.

### R · Island industries and charts (2026-12-30) [parallel]

- [x] T-R15 Audit the existing checklist. Separate completed engineering and measurements
  from outstanding playtests, edits, decisions and fixes.
- [x] T-R16 Let an island produce basic goods without a natural site. Test a farm on a coal
  island, costs, duplicate purchases, storage limits, resuming and version 15 saves.
- [x] T-R17 Offer the five industries in stores with costs, outputs and production status.
- [x] T-R18 Draw the island survey with a coastal vignette, shelf gauges and collector status.
- [x] T-R19 Engrave the home waters and draw hamlets with smoke, windmills and stores.
  Update the harbour picture on purchase. Check zoom, legibility, reduced motion and
  discovery boundaries.
- [x] T-R20 Check the integrated build, saves, map and warehouse screens. Passed 974
  targeted Vitest cases and 23 distinct headless checks, including the harbour picture
  after a farm purchase. Lint and typecheck passed. Playtest remains T-R14.

### R · Fleet orders and local play (2026-12-30) [parallel]

- [x] T-R21 Offer Assign route beside Change and Sell at home, including a captain and crew
  after the first local claim. Show fees, wages, fleet orders, ports and stock gauges.
- [x] T-R22 Load at a selected port. Deliver a quantity or top up to a target at ordered
  stops. Protect pickups for the return leg. Show the whole circuit on the chart.
- [x] T-R23 Supply the workshop shortfall and start construction. Resume a suspended loop
  or go home idle. Test partial loads, fresh stock, two ships and a lost port.
- [x] T-R24 Select the flagship or a captain on the chart, click for half ahead, double-click
  for full, and resume suspended orders explicitly. Keep panning and manual steering.
- [x] T-R25 Save itineraries and diversions and import version 16 games.
- [x] T-R26 Draw the sea serpent, group the sailing HUD on the left and shrink the activity
  card. Test narrow screens and keep the centre clear.
- [x] T-R27 Make calm claimed shores safe and reduce danger elsewhere in the starting sea.
- [x] T-R28 Separate the live dev server from a pinned local production build and test
  promotion, failed builds, isolation and stable play. Keep the fleet work on dev.
- [x] T-R29a Check the new fleet orders, steering, UI, saves and local servers. The 24
  focused interface cases and two live server checks passed. Lint and typecheck passed.
- [x] T-R29 Check collision warnings with the inshore speed cap at 60 and 45 hull.
  The playtest stays open under T-R14.
- [x] T-R30 Show the selected ship’s live route on the chart, including a paused circuit,
  delivery rules, pickups and workshop materials. Check map selection and resuming orders.
- [x] T-R31 Select a ship and resource, anchor and work through depletion and regrowth.
  Wait for room in that ship's hold. Warn across the map and stop from the warning.
  Save the order in version 18 and verify version 17 imports.
- [x] T-R32 Dismiss message tags by click or keyboard. Keep separate actions and new warnings.
- [x] T-R33 Promote the checked fleet and route card locally. Keep ongoing gathering and
  message changes in dev.
- [x] T-R34 Share games between the two local builds. Check existing saves, simultaneous
  tabs, test games and what stable does with dev-only orders.
- [x] T-R35 Show the semantic version and Dev or Stable on the start screen. Check both
  running builds and check the layout with large text and a full library.

- [x] T-R36 Pay for local outposts aboard first and from home second. Grant one locally
  staffed skiff per first claim. Keep the hiring allowance separate.
- [x] T-R37 Give the flotilla, ships, captains and named hands separate service records.
  Migrate older saves to version 19 without duplicating ships on existing holdings.
- [x] T-R38 Simulate repeating sales and capped purchases at independent local markets.
- [x] T-R39 Select a ship from a persistent flotilla list and show its passage progress.
- [x] T-R40 Open ports from the chart, inspect ships and stores and assign trade routes.
- [x] T-R41 Pursue a moving vessel, slow as needed and hail automatically.
- [x] T-R42 Stack dismissible notices at the right edge with no scrolling.
- [x] T-R43 Verify dev and the fleet pin can keep sharing games. All five live checks
  passed with save version 19, including two tabs and orders parked in stable.
- [x] T-R44 Keep all five flotilla gauges, the hold, helm and harvest controls in view
  at 1024×700 and 1280×800. Check keyboard and mouse dismissal while paused.
- [x] T-R45 Reclaim a local outpost after saving. Verify the same ship and crew remain
  and that the new claim still costs supplies.
- [x] T-R46 Keep the legend, fleet and port controls clear of one another on the whole
  chart. Verify dragging, persistent command and returning to the moving ship's position.
- [x] T-R47 Verify non-scrolling notices, the coastal speed cap and the damage ceiling.
- [x] T-R48 Have islands cover idle local crews and verify income over ten days.
- [x] T-R49 Teach the balance bot to use home stock for individual local claims and
  land a small skiff's actual food requirement. Both twelve-day island tests pass.
- [x] T-R50 Derive development patches from Git and show the build number on the title,
  in the menu and in saves. Test branch switches and patch resets.
- [x] T-R51 Assign minors in merged PR order and tag only verified commits.
- [x] T-R52 Have the local stable server follow passing releases and retain its pin on failure.
- [ ] T-R53 After the first approved PR merges, confirm its tag in GitHub and verify
  the automatic update on localhost. The local rehearsal used a temporary repository.
- [x] **T-R80 Install releases of any size on the stable server.** Asked for by Evan 2027-01-02. The pictures
  took a release from 16 MB to 116 MB in v0.30.0, past the 32 MB a command's output could hold, so
  `pnpm prod` stopped at startup and dev waited for it. The archive now goes through a file.

## Story · Arcadia

- [x] T-R54 Name the player, label saves and exports, and land on Arcadia on the chosen planet.
- [x] T-R55 Show Clara’s portrait and beach exchange. Offer lessons in her voice with a way to stop.

## Story · Lignite Mountain and Birch Landing

- [x] T-R56 Give Herschel and Beth illustrated claim conversations. Confirm the outpost
  cost before Herschel responds. Keep the coal site and harbour open for ordinary work.
- [x] T-R57 Remember the first anchorage at a market by any player ship. Unlock market
  prices and trade routes then. Keep settlement stores and management behind a claim.

## Story · The Reasonable Sea

- [x] T-R58 Correct Lignite Mountain and name Monument Island, Lesser Arcadia, Sabot
  and the Island of the Old Man for new games. See T-R61 for saved charts.
- [x] T-R59 Illustrate the Docent, Demeter, George, Lewis and Lisa. Show their conversations
  on Claim and the monument story on first anchoring.
- [x] T-R60 Draw the statue, mine runoff and a single tree that returns each morning.
  Keep farming, jewellery and the plank stack in the illustrations and story.
- [x] T-R61 Refresh default names when reopening games on Brim Adjacent Again.
  Keep the landmark identity, visits, claims and player progress.
- [x] T-R62 Draw loose logs drifting from Birch Landing with the game clock.
- [x] T-R63 Sign the flagship with the character’s name and rank. Check every five-level
  boundary and both conditions for God Emperor.

## Chart and sailing controls

- [x] T-R64 Keep a remote location under the pointer all the way to maximum zoom.
  Support dragging there. Return to the helm on Ship or R.
- [x] T-R65 Replace the second ship panel with a watch line and expandable flagship
  controls. Keep the gauges, Clara’s highlights, repairs, cargo and crew accessible.
- [ ] T-R66 Check the updated layout and zoom on the dev page during play.

## Helm, stores and diplomacy · parallel work on the helm, workshop and captains

- [x] T-R67 Move sailing commands to Esc and the day, sea and depth to the helm.
  Draw the compass rose and signal immediate supernatural danger.
- [x] T-R68 Warn only about imminent crossings and clear the alarm after turning away.
- [x] T-R69 Separate food, fuel and freight across loading, fitting, crew and salvage.
  Let Q store cargo and resupply locally, including with short supplies or full shelves.
  Recheck coastal steering and low-speed approaches with the lighter freight load.
  Use the same freight weight for the gathering bot’s return trips.
- [x] T-R70 Size workshop jobs by spaces. Support dragging to move or remove a job,
  keyboard operation, refunds and abandonment safeguards.
- [x] T-R71 Show ship and crew together and separate the two legs of a supply run.
- [x] T-R72 Start powers Unaware. Cover first contact, borders, treaties, attacks
  and migration of earlier agreements.
- [ ] T-R73 Play through the command page, alarm timing, dragging, resupply and new
  captains layout at normal and enlarged text sizes.

## Island welcomes

- [x] T-R74 Show the local contact ashore and on known island pages. Keep claims
  separate and preserve the original dialogue and confirmation.
- [x] T-R75 Give all eight contacts distinct wary, neutral and warm greetings and
  portraits. Test market goodwill, non-market stability and Clara’s welcome.
- [ ] T-R76 Play through Beth’s changing welcome, Herschel’s handover and a return
  to Clara. Check the picture and text together on a small display.

## Before the pull request

- [x] **T-R77 Make the browser checks pass.** Reproduced all 17 failures from the quiet run
  on 2026-12-30. After `pnpm build`, all 225 checks in the 11 files below passed with
  `BUILT=1 pnpm exec playwright test <files> --workers=4`. The four test changes account
  for the redesign. The visibility thresholds, input guards and timeouts are unchanged.

  | Original check | Finding | Resolution |
  |---|---|---|
  | `access:382` lesson | Game | At double text size, reserve space for notice buttons and let the lesson text scroll. |
  | `access:400` | Game | Display the weather reply immediately so the paused stack and count update together. |
  | `lessons:178` ports | Game | Reveal the highlighted shore card when the side panel or target changes size. |
  | `record:252`, two sizes | Game | Leave clearance for the fuel gauge and crew text at the scroll edges. |
  | `stow:87` | Game | Let the longer resupply command wrap inside the island card. |
  | `workshop:508` 1280x800 | Game | Share the hold row with provisions where they fit, leaving the third recipe visible. |
  | `version:109`, three sizes | Test | T-R67 puts the version last in the actions column beside the key guide. |
  | `fleet:392` | Test | T-R69 reserves 18 provisions outside freight. Load 55 units beyond those and verify capacity with and without the fitting. |
  | `captains-slips:71` twice | Game performance | Skip drawing the chart and refreshing the HUD behind orders. Keep autosaves and both double-press checks. |
  | `captains-slips:231` click | Test timing | Offer expiry waits for the hourly check, about 10 seconds of a 12-second budget. No unintended acceptance reproduced. Leave the check intact. |
  | `events:71` | Test | T-R72 requires Bureau contact before a tagged fish can appear. Keep the natural event roll. |
  | `paper:209` | Game | Prepare the paper textures before the asynchronous game import. |
  | `zoom:130` | Test | T-R67 put the compass under the pointer. Verify the new off-centre point hits the chart before wheeling. |

- [x] **T-R78 Make the tests cheaper.** Asked for by Evan 2026-12-30: "We only need to do the tests that
  are relevant to the scope of the change." Measured that day:
  - `pnpm check` starts the unit tests and the browser at once. The load reached 200 on 16 cores, it took
    17 minutes, and 19 browser checks and one unit test failed only for that reason.
  - Changing one rule or one word affects 202 of 227 test files, since most load the whole game.
  - Twelve files take half the time. The longest are `test/bot/hunting`, `test/sim/tales`,
    `test/bot/pace` and `test/sim/orders-a`, `-b` and `-c`.
  - `test/bot/hunting` takes 190 to 255 seconds alone, against a limit of 300.

  Done when the browser and unit tests don't starve each other, no file comes near its limit alone, and a
  change of words runs a small part of the suite. No rule loses the test that would notice it breaking.

  **Checked 2026-12-30.** After the build, `pnpm check` runs lint, types and a single six-worker
  Vitest pool together. The browser gets the machine next, with two workers locally and four
  in CI. A stand-in verified the order, failure report and exit status. The orchestrator runs
  the browser checks.

  The six-worker unit run took **229.81 s** for 6,155 tests in 230 files. Vitest's affected-file
  graph for a single changed path picked 57 files for `src/content/contacts.ts`, 56 for
  `src/sim/queue.ts` and none for `src/ui/Hud.tsx`. The seven checks that read files directly
  bring those totals to **64, 63 and 7**. Story validation runs once at the root. The hook defers
  146 named files in `test/helpers/slow.ts`, including groups that cost at least 400 ms each
  and run together on most edits. New files remain eligible by default.

  **Seconds per file.** Before comes from focused runs with up to four workers in this worktree.
  After comes from the full six-worker run. Load varied, so these measure elapsed time under
  different conditions. Each game a test changes is a private copy or a new game. All seeds,
  days, choices, save checks and the hunt's stopping rule remain in place.

  | File under `test/` | Before | After |
  | --- | ---: | ---: |
  | `app/queue.test.ts` | 0.81 | 0.49 |
  | `app/session.test.ts` | 26.83 | 25.66 |
  | `bot/bot.test.ts` | 21.52 | 19.02 |
  | `bot/empire.test.ts` | 27.26 | 27.83 |
  | `bot/hunting.test.ts` | 107.71 | 81.02 |
  | `bot/pace.test.ts` | 49.73 | 46.48 |
  | `render/bands.test.ts` | 19.57 | 17.07 |
  | `render/themes.test.ts` | 27.58 | 11.95 |
  | `sim/berth.test.ts` | 21.47 | 25.41 |
  | `sim/boats.test.ts` | 39.01 | 30.58 |
  | `sim/drives.test.ts` | 13.44 | 9.99 |
  | `sim/hulls.test.ts` | 26.26 | 29.83 |
  | `sim/orders-a.test.ts` | 58.81 | 47.49 |
  | `sim/orders-b.test.ts` | 67.87 | 46.64 |
  | `sim/orders-c.test.ts` | 57.63 | 50.02 |
  | `sim/pilot.test.ts` | 25.98 | 19.73 |
  | `sim/queue.test.ts` | 8.67 | 6.18 |
  | `sim/schemes.test.ts` | 34.01 | 28.58 |
  | `sim/sieges.test.ts` | 23.41 | 6.03 |
  | `sim/sites.test.ts` | 27.04 | 48.16 |
  | `sim/tales.test.ts` | 43.20 | 36.73 |
  | `check.test.ts` | new | 1.11 |

- [x] **T-R79 Fix what the review of PR #19 found.** Approved by Evan 2026-12-30.
  - Chasing a patrol that is already hunting the player opens the fight. Today the fight starts, its event is
    dropped, and the game stands still with nothing on screen.
  - A market route keeps its crew's food aboard and doesn't stop in silence when the island has none.
  - A captain diverted just after serving a stop doesn't serve it twice.
  - An island pays its captain between orders only while they sail a skiff.
  - A commit runs a changed file's own tests, even those `test/helpers/slow.ts` puts off.

## N · The new disc

From [the backlog](docs/backlog/new-disc.md), which has the decisions and the stages. Branch `new-disc`.

- [x] **T-N01 Start saves afresh.** Refuse a save from before version 23 with a plain message, and leave it
  where it is, since the stable copy still opens it. Delete the migrations, their fixtures and tests, and
  whatever only they used.
- [x] **T-N02 Give every sea a difficulty** and read that in place of `ring`, on the old disc, with nothing
  playing any differently.
- [x] **T-N03 Make the land.** Twelve rim seas, eight deep, four inner and the hub, at the new size, with
  Arcadia's sea moved whole. Depth and current turned round. Freeze it. [Survey](docs/new-disc-survey.md).
- [x] **T-N04 Make the water.** Crossings by O2b, the deep open to a frigate, and the Reasonable Sea safe
  with the wind behind a sail.
- [x] **T-N04b Mend the water.** Give crossings room to turn, charge wear by progress in either
  direction, and mend the warnings, orders and encounters at the border.
- [x] **T-N05 Fit the views.** World and local views, weather and frame time at the new size.
- [x] **T-N05b Move The Audible Edge.** Three seas widdershins, where the canon has it. Greenwood takes the
  third turnwise.
- [x] **T-N06 Sail it.** Bots to the next sea each way and back, [the lessons' words](docs/new-disc-words.md)
  and the PRD. The orchestrator runs the full checks once before the merge.
- [x] **T-N07 Fix what the review found.** The page half and the simulation half, with tests for the rules that
  had none.

## U · Claiming, and the first story: Ur-Gamesh

From [claiming an island](docs/backlog/claiming.md) and [Ur-Gamesh](docs/backlog/ur-gamesh.md). Branch
`ur-gamesh`. Evan asked on 2026-12-31 for the seas to be built in parallel, one of them first, and for a
test game that begins in a sea, to try out its story. T-C01, T-C02 and T-U01 ran side by side, then T-U02 and
T-U03.

- [x] **T-C01 Claim an island** by settling its contact's problem, by coin or by force, and bring a sea to a
  head at its ruler's island. No sea has any problems until T-U02.
- [x] **T-C02 Begin a test game in any sea** on the rim, go straight to an island in it, and start it again.
- [x] **T-U01 The place.** Nine islands, their contacts and portraits, and the clay chart.
- [x] **T-U02 The story.** The first landing, the eight problems, King Shumeb, the choice and what it leaves
  behind.
- [x] **T-U03 The goods and the dangers.** Bitumen, tar, the engine and the boat for sale, dust storms and
  Gatherers.
- [x] **T-U04 Check it.** Two reviews, the full suite once, and the merge. Then Evan plays it.
- [x] **T-U05 Put what the quests need to hand in a test game.** Whatever a story asks for counts as fetched, in every
  sea, and each errand still has its scene. Evan asked for it on 2026-12-31.

## P · Pictures of what comes of each decision

Evan asked on 2027-01-01 for everybody's portrait, then a picture for each of the 113 big decisions in
[the list](docs/PORTRAITS.md#what-comes-of-each-decision). One commit for each sea, with its Codex tokens in
the message. Stop if Codex reaches its limit and ask Evan. Decisions that end the same way can share a picture.

- [x] **T-P01 The people.** Greenwood and the other nineteen seas and stopovers (D-187, D-188).
- [x] **T-P02 The Reasonable Sea.** 10 decisions.
- [x] **T-P03 Ur-Gamesh.** 10 decisions.
- [x] **T-P04 Greenwood.** 5 decisions.
- [x] **T-P05 Mai Tai Town.** 6 decisions.
- [x] **T-P06 The Afterglow.** 9 decisions.
- [x] **T-P07 The Small Hours.** 8 decisions.
- [x] **T-P08 The Place It Breathes Out.** 4 decisions.
- [x] **T-P09 Blue Murder.** 6 decisions.
- [x] **T-P10 The Neighbours.** 4 decisions.
- [x] **T-P11 The Bleeding Edge.** 4 decisions.
- [x] **T-P12 Kopekiya.** 7 decisions.
- [x] **T-P13 Tena.** 3 decisions.
- [x] **T-P14 Not Amused.** 7 decisions.
- [x] **T-P15 Up to the Hilt.** 2 decisions.
- [x] **T-P16 Inherent Vice.** 3 decisions.
- [x] **T-P17 Over My Dead Body.** 3 decisions.
- [x] **T-P18 Pleasure.** 7 decisions.
- [x] **T-P19 Fixing To.** 2 decisions.
- [x] **T-P20 Much Obliged.** 2 decisions.
- [x] **T-P21 Finders Keepers.** 4 decisions.
- [x] **T-P22 The Asylum.** 5 decisions.
- [x] **T-P23 The United.** 2 decisions.

## Q · Answers to the questions of 2027-01-01

Evan agreed to the recommendations in [the questions](docs/QUESTIONS.md) on 2027-01-01.

- [x] **T-Q01 Force and fights.** A show of arms on an empty shore, number keys for answers, the work left at the
  machine, guns and hands in the warnings, letting pirates go, and what mending sails buys (questions 2 and 21 to 25).
- [ ] **T-Q02 The endings.** Write who asks why after each ending, with Evan (question 26).
