# DECISIONS — the Ledger

The durable *why*. One entry per decision with a **real trade-off** — what was chosen, what was rejected, and why. Append-only; newest at the bottom. The agent drafts the entry; the human confirms it.

The 24 design choices made in the 2026-12-26 interview, with what each one beat, are in `PRD.md` §14.
All were chosen by Evan. The entries below are the ones that shape the code or the process.

## D-001 · 2026-12-26 · Browser game in TypeScript *(confirmed by Evan 2026-12-26)*
**Chose:** TypeScript with Vite, Vitest, Biome, pnpm and prek, as in `interactive/`. Overrides the portfolio's Python defaults.
**Rejected:** Godot, which has a real editor and an easier road to Steam but needs a new toolchain and is harder for an agent to test.
**Why:** a link is the easiest thing to share, and everything can be checked from the command line.

## D-002 · 2026-12-26 · The simulation is separate from the screen *(confirmed by Evan 2026-12-26 as "solo first, MP-ready")*
**Chose:** a pure, seeded, fixed-step simulation that takes commands and returns events. The page only draws state and sends commands.
**Rejected:** game objects that update and draw themselves, which is quicker for the first milestone.
**Why:** it gives replayable bugs, a bot that can play thousands of games, and a route to multiplayer. Cost: more structure up front, and animation needs smoothing between steps.

## D-003 · 2026-12-26 · Any future multiplayer runs on a server, not in lockstep *(confirmed by Evan 2026-12-26)*
**Chose:** promise exact replay only on the same browser engine.
**Rejected:** fixed-point maths that gives identical results on every machine.
**Why:** traffic-jam D-009 showed that floating-point results differ slightly between platforms. A server that owns the state doesn't care; lockstep would. Avoiding ordinary maths everywhere is a high price for a feature that is out of scope.

## D-004 · 2026-12-26 · Canvas 2D, no game engine *(confirmed by Evan 2026-12-26)*
**Chose:** draw the chart with the browser's own Canvas 2D.
**Rejected:** PixiJS or Phaser, which are faster with thousands of sprites and offer shader effects.
**Why:** the art is ink lines and text, which Canvas does well, and Phaser wants to own the game loop that D-002 keeps separate. Revisit if a frame takes over 8 ms in M6, when the sea fills up. The renderer is one folder, so it can be replaced.

## D-005 · 2026-12-26 · Preact for menus *(confirmed by Evan 2026-12-26)*
**Chose:** Preact components over the canvas for the HUD, ports, crafting and empire screens.
**Rejected:** plain DOM code as in traffic-jam; drawing menus on the canvas.
**Why:** later milestones are heavy with lists and forms, which plain DOM code handles badly. Canvas menus would lose keyboard and screen-reader support. Cost: one small dependency.

## D-006 · 2026-12-26 · Headless browser allowed in this repo *(confirmed by Evan 2026-12-26)*
**Chose:** automated checks in headless Chromium through Playwright, against the local server only.
**Rejected:** image files rendered without a browser; asking each time, which is the global default.
**Why:** a game's input, layout and frame loop only really exist in a browser. The global rule's reasons, slow exploration and tabs opening in Evan's own Chrome, don't apply to an invisible scripted run. Evan's Chrome stays off limits.

## D-007 · 2026-12-26 · Saves stay in the browser *(confirmed by Evan 2026-12-26)*
**Chose:** local saves with a version number, plus export to and import from a file.
**Rejected:** accounts and cloud saves.
**Why:** no server means no login, no cost and nothing to secure. Cost: clearing browser data loses the game unless it was exported.

## D-008 · 2026-12-26 · Public from the first commit *(confirmed by Evan 2026-12-26)*
**Chose:** public `EvanWAppel/sea-farer` with standard protection on `main` (pull request required, 0 approvals).
**Rejected:** private until M4; local only.
**Why:** Evan's choice. Consequence: anything committed is published at once, so drafts and unedited text are visible. The playable game is still not deployed until after M4.

## D-009 · 2026-12-26 · Coin and independent islands arrive in M3 *(confirmed by Evan 2026-12-26)*
**Chose:** one currency, and unaligned islands with ports, both introduced with trading in M3.
**Rejected:** pure barter; leaving every other port to the factions in M6.
**Why:** the M0 review found that wages, prices, "nearest port" and claiming by agreement all relied on money and ports that no task built. M3 is the first milestone that needs them.

## D-010 · 2026-12-26 · Saves carry the whole planet, not just its seed *(confirmed by Evan 2026-12-26)*
**Chose:** store the generated planet inside each save.
**Rejected:** storing the seed and generating the planet again on loading, which makes smaller files.
**Why:** the generator will change in later milestones. With a seed alone, every change would move the islands under existing games. Cost: larger saves, and a planet name shared between friends only matches on the same version of the game.

The 18 choices from the interview after the M1 playtest are in `PRD.md` §15.

## D-011 · 2026-12-26 · The wind can stop you *(chosen by Evan 2026-12-26)*
**Chose:** no sailing within 45° of the wind, fastest with it straight behind, and a crew that rows the bow around when you stall.
**Rejected:** the M1 rule, where any heading worked and only the speed changed; oars as a slow way to go anywhere.
**Why:** Evan's playtest: the wind should matter to steering. Upwind trips now need tacking. Cost: harder to learn, and the bot and later every other boat needs a pilot that can tack. Real boats are usually fastest with the wind on the quarter; the game is simpler to read if behind is best.

## D-012 · 2026-12-26 · Old saves are scaled up with the disc *(confirmed by Evan 2026-12-26)*
**Chose:** M1 saves open in M2 with every position and coast multiplied by 1.4, and new sites added.
**Rejected:** refusing old saves; keeping old planets at their old size inside a larger disc.
**Why:** scaling keeps every rule about spacing true, so nothing else needs a special case. Cost: an old planet keeps its 120 or so islands and feels emptier than a new one.

## D-013 · 2026-12-26 · Orders take effect at once *(confirmed by Evan 2026-12-26)*
**Chose:** a command changes the game the moment it is given; time then moves separately.
**Rejected:** queueing commands until the next tick, as in M1.
**Why:** ports and crafting happen while the world is paused, so a queue would leave every screen showing stale numbers, and it lost orders on saving (T-113). Replays still work: a command is recorded against the tick it came before.

## D-014 · 2026-12-26 · Danger always leaves time to act *(confirmed by Evan 2026-12-26)*
**Chose:** the rim warning comes about 14 seconds before the point of no return; a site never strikes on the first load after its last warning; no single hit sinks a sound boat.
**Rejected:** warning only once the danger is real, which the M2 review showed was too late to survive in most winds.
**Why:** losing the boat costs everything aboard, so it should follow from a choice. Cost: pushing your luck is a little safer than it could be.

## D-015 · 2026-12-26 · Build ahead of the playtests *(chosen by Evan 2026-12-26)*
**Chose:** build M3 onward in one go, as a stack of branches with one pull request each, none merged until Evan has played it.
**Rejected:** the plan's own rule, that nothing starts until the last milestone has been played.
**Why:** Evan asked for it, with a lot of tokens to spend. Cost: a playtest that changes an early milestone means changing everything stacked on it. Milestones still close only when Evan has played them, and M4's "is it fun?" still comes before anything is deployed.

## D-016 · 2026-12-26 · Ordinary boats exist only near the player *(drafted, awaiting Evan's confirmation)*
**Chose:** traders and pirates appear out of sight within a day or so of the player, and are forgotten when far away.
**Rejected:** a fixed population sailing the whole disc all the time.
**Why:** every boat sails by the player's own rules, which is costly, and nobody can tell what an unseen trader did. Anything that should matter from afar, like the factions' fleets in M6, is kept and tracked separately.

## D-017 · 2026-12-26 · Coin is never lost with the ship *(drafted, awaiting Evan's confirmation)*
**Chose:** losing a ship costs the ship, its gear, its cargo and its crew. Coin stays.
**Rejected:** losing some or all of the coin too.
**Why:** `PRD.md` §7 lists what is lost, and coin isn't on it. It also makes selling cargo before a dangerous trip a real choice.

## D-018 · 2026-12-26 · In a fight, sides take whole turns, and muskets don't sink ships *(drafted, awaiting Evan's confirmation)*
**Chose:** one side moves and acts, then the other. Muskets hurt sails and crew only; hulls are safe until deck guns arrive in M5.
**Rejected:** taking turns ship by ship in order of speed; letting muskets hole a hull.
**Why:** whole turns are easier to read and to plan, and they still work with three ships a side. Muskets that thin crews lead to boarding, which is what Evan asked for in `PRD.md` §15.

## D-019 · 2026-12-26 · A pirate giving chase can't be talked out of its toll *(drafted, awaiting Evan's confirmation)*
**Chose:** hailing a pirate that is already chasing you brings on its demand. After any dealing with one, no pirate tries again for a day, even if you sank it.
**Rejected:** letting whoever hails first set the terms, which made tolls optional; a quiet spell remembered only by the pirates still afloat, which made sinking one bring the next sooner.
**Why:** a toll you can always dodge isn't a choice. Cost: one more number in the save.

## D-020 · 2026-12-26 · Traders get away about half the time *(drafted, awaiting Evan's confirmation)*
**Chose:** fights start with the ships four hexes apart. Between two computer captains, a weaker trader that runs escapes in about half of fights.
**Rejected:** five hexes, where two in three escaped; three, where one in three did.
**Why:** robbing traders should pay, but not every time. A person who shoots the sails first should do better than the computer does.

## D-021 · 2026-12-26 · Taking a ship takes everything aboard it *(drafted, awaiting Evan's confirmation)*
**Chose:** commandeering brings the ship's coin and cargo along with it. You choose what to carry over from your old ship.
**Rejected:** coin only for looting, which left the money to vanish with the ship you were standing on.
**Why:** it is what anybody would expect. Taking a ship already has a price: your old one, and hands enough to sail the new one.

## D-022 · 2026-12-27 · No robbing somebody you have just traded with *(drafted, awaiting Evan's confirmation)*
**Chose:** once you have traded with a boat, you can't demand its coin in the same meeting, whichever of you sold. You can still attack.
**Rejected:** leaving it open, which let you buy a trader's cargo, demand your money back and keep both.
**Why:** the two together made cargo free, for no more risk than the demand alone.

## D-023 · 2026-12-27 · Mending in a fight stops at 50 *(drafted, awaiting Evan's confirmation)*
**Chose:** repairs during a fight bring sails or hull back to 50 at most, the same as a patch at sea.
**Rejected:** 70, which made picking a small fight a cheaper repair than a visit to port.
**Why:** a fight shouldn't leave your ship in better order than a harbour would.

## D-024 · 2026-12-27 · An island you lose or let go won't have you back for five days *(drafted, awaiting Evan's confirmation)*
**Chose:** after you let an island go, or it throws you out, nothing claims it again for five days: not coin, not an outpost, not force. A port that beats you off holds out for three.
**Rejected:** no wait, which let you drop an outpost in open unrest and found it again, calm, for a few planks; and take, drop and retake one port for endless coin.
**Why:** neglect has to cost something (`PRD.md` §2). Cost: a list in the save of who is still cross with you.

## D-025 · 2026-12-27 · Goodwill comes from the right trades, and can go below zero *(drafted, awaiting Evan's confirmation)*
**Chose:** a port likes selling you what it makes and buying what it doesn't, most of all what it lacks. The other way round costs goodwill at the same rate. Goodwill runs from -100 to 100.
**Rejected:** goodwill for every coin that changes hands, which let one crate go back and forth until they loved you; stopping at zero, which made every attack after the first free.
**Why:** friendship should come from being useful. Cost: buying provisions at a port that doesn't make them loses a little.

## D-026 · 2026-12-27 · A raid is your fight only if you are there *(drafted, awaiting Evan's confirmation)*
**Chose:** raids are announced at least a day ahead. If you are beside the island in an armed ship, you fight them at sea. If not, the garrison, the fort and the islanders settle it, and you hear how it went. They go for weakly guarded islands first.
**Rejected:** fighting every raid by hand, wherever you are; settling them all by dice.
**Why:** it makes where you are matter, and gives forts and garrisons a job.

## D-027 · 2026-12-27 · Taking a port by force costs you the whole region's goodwill *(drafted, awaiting Evan's confirmation)*
**Chose:** attacking costs 40 goodwill at every port in the region, win or lose, and the island starts resentful, making and paying nothing until it settles.
**Rejected:** a price paid only at the port attacked.
**Why:** otherwise force is simply the cheaper way to do everything, and coin and patience are for people who can't shoot.

## D-028 · 2026-12-27 · One ship can keep about eight islands *(drafted, awaiting Evan's confirmation)*
**Chose:** numbers at which the bot, which never dawdles, keeps eight islands on every planet tried and starts losing them at twelve. Each warning comes at least three minutes before the next, or the revolt.
**Rejected:** a cap on islands; warnings eighty seconds apart, which is about one crossing.
**Why:** the limit should be your own attention, and it is what makes captains worth having in M7. Not solved: a big empire earns about nothing, as its islands eat most of what they make.

## D-029 · 2026-12-27 · Hulls differ by slots, and slots by kind *(drafted, awaiting Evan's confirmation)*
**Chose:** each of the six hulls has a fixed number of slots for arms, sails, plate, holds and gadgets. A fitting goes only in its own kind of slot, and most have a drawback.
**Rejected:** any fitting in any slot, where every ship ends up all guns; free-form building, which `PRD.md` rules out.
**Why:** it gives each hull something it is for, and a refit something to think about.

## D-030 · 2026-12-27 · Your other ships wait in your own harbours *(drafted, awaiting Evan's confirmation)*
**Chose:** four ships at home and two at each other harbour of yours. They cost nothing to keep, can't be raided by themselves, and are lost with the island. A beaten ship can be sent home with half its least crew, if you can spare them.
**Rejected:** upkeep for idle ships, one more bill for owning things; ships kept anywhere, which would make harbours pointless.
**Why:** keeping ships should be a pleasure until captains need them in M7. Known gap: a laid up ship is also free storage.

## D-031 · 2026-12-27 · Seven people with names, one to a job, among the ordinary hands *(drafted, awaiting Evan's confirmation)*
**Chose:** a cook, bosun, pilot, carpenter, surgeon, gunner and forager, each with a wage and a trait. They look for work in ports, count as hands, and can die in a fight. Three days behind with their pay, they leave when you next sail from a port.
**Rejected:** naming every hand, too many to care about; experience levels, which would make losing one a reason to reload.
**Why:** losing somebody should be felt, and replaceable. A full set costs about 25 coin a day.

## D-032 · 2026-12-27 · A lost ship takes its name with it *(drafted, awaiting Evan's confirmation)*
**Chose:** the boat you wash up in has a name of its own.
**Rejected:** keeping the old name, as if nothing had happened.
**Why:** small, but it makes a ship something you had.

## D-033 · 2026-12-27 · Guns fire to the sides, and can sink a ship *(drafted, awaiting Evan's confirmation)*
**Chose:** deck guns bear to the sides only, a bow chaser ahead only, and both hurt the hull. A holed ship goes down, and you pick up half of what sinking a beaten one would have given you. Muskets still never sink anybody.
**Rejected:** guns that fire all round, which are muskets with a longer reach; full wreckage from a ship shot to pieces.
**Why:** where you point the ship becomes the whole art of a gun fight, and there is a reason to stop shooting while there is still a ship to take.

## D-034 · 2026-12-27 · Everybody judges a ship by the same sum *(drafted, awaiting Evan's confirmation)*
**Chose:** one number for how strong a ship is, from its hull, hands, arms and plate, fitted to how fights between bots really go. Pirates use it to pick on you, raids and militias use it, and so do the odds you are shown.
**Rejected:** separate rules of thumb for each.
**Why:** the odds should be true. In the fights run so far, a ship half as strong again won 82% of the time. Known gap: it thinks better of a leviathan full of guns than it should. After review, a ship with guns and no muskets counts for more than it did (0.24 a gun, from 0.16): those were a third weaker on paper than in a fight.

## D-035 · 2026-12-27 · Four powers that live without you *(drafted, awaiting Evan's confirmation)*
**Chose:** the Bureau, the Company, the Unmoored and the Attendants earn, settle, build walls, trade and go to war by weighing up what they could do, each with its own temper, and drawing one plan by chance. Their fleets are numbers in a list until you are near enough to see them.
**Rejected:** scripted expansion; giving each power real ships everywhere, which the frame budget would not survive.
**Why:** the map should change without you, and differently on each planet. On 96 planets run for 300 days, nobody held more than 40% and nobody fell.

## D-036 · 2026-12-27 · Independent ports near home last *(drafted, awaiting Evan's confirmation)*
**Chose:** the powers want free ports less the nearer they are to the hub, and leave your home region alone until day 25.
**Rejected:** treating every port alike, which left one in ten free by day 60.
**Why:** talking a port round is the peaceful way to grow, and it needs ports to talk to.

## D-037 · 2026-12-27 · You can always see what they would say *(drafted, awaiting Evan's confirmation)*
**Chose:** whether a power agrees to a truce, a pact or tribute follows from might, opinion and its other wars, with no dice, and the reason for a no is shown before you ask.
**Rejected:** a chance of success on each offer, which invites reloading.
**Why:** diplomacy should be something to work at, not a slot machine.

## D-038 · 2026-12-27 · The Company and the Unmoored take what is badly guarded, war or no war *(drafted, awaiting Evan's confirmation)*
**Chose:** two of the four attack weak islands of yours in peacetime, with at least a day's warning, unless you pay them or they like you enough. In a war, tribute at three times the price buys peace from anybody.
**Rejected:** attacks only in a declared war; no way out of a war you are losing.
**Why:** garrisons have to matter. Six islands with four hands each and nobody visiting lose about two in 60 days; with ten hands each, almost none.

## D-039 · 2026-12-27 · A big ship costs more to mend *(drafted, awaiting Evan's confirmation)*
**Chose:** mending takes goods or coin in proportion to how tough the hull is.
**Rejected:** one price for every hull, where patching a captured leviathan and selling it was free money. Also tried and dropped: ports that deal in bulk farther out. It doubled what a skiff could earn, and gave a brig's hold almost nothing more to carry.
**Why:** a big ship should cost something to own. Found in review.

## D-040 · 2026-12-27 · Attack somebody and they won't talk for five days *(drafted, awaiting Evan's confirmation)*
**Chose:** a power whose island you attack hears no offer of peace or tribute for five days, and attacking one you are paying offends all four, like breaking a treaty.
**Rejected:** peace for sale at any moment. A sloop could take an island, buy peace for about 45 coin, and do it again: 20 islands in as many tries.
**Why:** taking an island should start something. Open question: in a rough model, that trick was the only sure way to win in time, so campaigns may now be too long. M7's captains should help, and M8 has to measure it.

## D-041 · 2026-12-27 · Captains are numbers until you can see them *(drafted, awaiting Evan's confirmation)*
**Chose:** captains sail, carry, eat and are paid by the hour, like the powers' fleets, and become a real ship near you. They come from ports once you hold three islands besides home, and take a wage by the size of their ship.
**Rejected:** simulating every ship all the time, which the frame budget can't pay for.
**Why:** eight captains cost 5 to 12 ms on a busy machine for a whole day of play, which is four minutes long.

## D-042 · 2026-12-27 · A captain with no loyalty left hands the ship back *(drafted, awaiting Evan's confirmation)*
**Chose:** pay and work raise loyalty; idleness, debts and defeats lower it. A power that dislikes you may bid for an unhappy one, and you get notice to match it. If you don't, they leave with the ship. At zero they bring it to a harbour of yours and go.
**Rejected:** captains who vanish with a ship unannounced.
**Why:** losing one should be your doing, and you should have seen it coming.

## D-043 · 2026-12-27 · Up to three a side, only when you bring company *(drafted, awaiting Evan's confirmation)*
**Chose:** you order each captain's ship in turn, or leave it to them. The other side never has more extra ships than you have captains, and pirate packs appear only in the middle ring and the rim. When the ship you were fighting is beaten, the rest of its pack breaks off.
**Rejected:** a pack that fights on, because losing your own ship ends the fight for you: even sides then won only 38 to 40%. Packs against a player alone.
**Why:** even fights should be even. Measured: 50.5% at two a side and 51% at three.

## D-044 · 2026-12-27 · Raids are settled out of sight *(drafted, awaiting Evan's confirmation)*
**Chose:** a captain told to raid goes for the weakest thing a power you are at war with has, and it is settled by strength and luck. The rules can say the odds and the coin beforehand, for the screens to show.
**Rejected:** raids without a war, and fighting each one yourself.
**Why:** the point of captains is not having to be there.

## D-045 · 2026-12-27 · Captains don't come free, and raids run dry *(drafted, awaiting Evan's confirmation)*
**Chose:** in a harbour of yours a captain signs on hands, up to the least the ship needs, at the usual price. Putting one in a dearer ship costs what it would have cost more to hire them for it. An island that is robbed loses a quarter of its strength, and nobody sails for less than 10 coin. A captain at zero loyalty takes no more orders, and pay won't win them back.
**Rejected:** leaving hands lost for good, which slowly made every captain useless; free promotion, which got you a leviathan's captain for a skiff's fee; raiding the same power for ever, for loyalty and no coin.
**Why:** a rules review found each of these, and players would too.

## D-046 · 2026-12-27 · A region can look after itself, and twelve of them open the hub *(drafted, awaiting Evan's confirmation)*
**Chose:** in a region you control you can build one office. While it stands and is paid, the islands you hold there feed each other and count as visited. They still need hands and walls, and can still be raided and taken. An office costs 4 coin a day, out of the 6 that each working island there sends it. The hub opens at 12 regions, not 16.
**Rejected:** more food on every island, which only moves the ceiling; captains who buy food, which makes them compulsory; leaving it, since given 48 islands and eight captains the bot was down to 14 islands and 2.3 regions in 30 days, with 85% of the losses from hunger.
**Why:** holding has to be harder than taking, but not impossible. Twelve is the fewest that is most of the disc, which is what PRD §1 asks for.
**Measured** on six planets with the campaign bot: given 12 regions it still holds 11.3 after 60 days, 11 at worst. From a skiff it has 5.8 on average at day 200 and 6.2 at day 375, about 25 hours of play, and never reached 12. The other powers fill the planet first, to about 145 islands by day 300, and this bot never starts a war. So holding enough is shown, and getting there is not. T-906 has to show it, with a bot that fights. *(Later: it did, on 2 of 10 planets. The figures from a skiff here were held down by a fault in the bot, which could never build again once it had lost four ships. See D-054.)*

## D-047 · 2026-12-27 · The machine is settled, not sunk *(drafted, awaiting Evan's confirmation)*
**Chose:** going down is two fights. The first, once won, stays won, so you can go home and mend before the second. First whoever minds most that it is you. Then the machine and what looks after it: work beside it for enough turns while it pushes you away, or put its wardens out of the fight. Then it asks one question, with three answers. Each is an ending and changes the planet you go on playing on.
The wardens are matched to the ships you bring, counting each as at least three quarters crewed and counting its plate, so leaving people on the beach doesn't make it easier.
**Rejected:** a bigger ship with more hull; several kinds of victory (turned down in PRD §14); two fights in a row with no way back, which would mean doing the first again after every loss.
**Why:** a last fight should ask for something the others didn't. The question is the ending, so you should be able to live with it.

## D-048 · 2026-12-27 · Landmarks are cards with a choice *(drafted, awaiting Evan's confirmation)*
**Chose:** hand-made places, each on an island of its own, with a few lines and two to four choices, told once. The same cards carry M9's events.
**Rejected:** landmarks that are only scenery; a script for each.
**Why:** a card is data, so Evan can edit every word and number of it.

## D-049 · 2026-12-27 · Five saved games, and the first keeps its old name *(drafted, awaiting Evan's confirmation)*
**Chose:** five places for games. The first is kept under the names the game has always used in the browser, the others under the same names with a number.
**Rejected:** moving every save to new names, which risks the one game a player has; as many games as you like, since a browser gives a page only a few megabytes.
**Why:** a game begun in any earlier version is simply place one. Five long games fit.

## D-050 · 2026-12-27 · All sound is made in the browser from code *(drafted, awaiting Evan's confirmation)*
**Chose:** every sound and note is made as it is heard, from oscillators and noise. The music is composed as it plays, from the ring, the hour and the danger. `docs/SOUND.md` lists every sound.
**Rejected:** recordings or bought music, which need licenses, downloads and a record of sources; no music.
**Why:** nothing to license and nothing to fetch. What it costs is that nobody knows yet whether it is any good: it was set by measuring, and needs Evan's ears.

## D-051 · 2026-12-27 · Keys only ever change places *(drafted, awaiting Evan's confirmation)*
**Chose:** moving a key swaps it with whatever was on the new one. There are two sets, one for the sea and one for fights. Escape, Enter, Space, Tab and the arrows stay put.
**Rejected:** free choice, where two things can end up on one key and something can be left with none; one set for everything, since the same letters already mean other things in a fight.
**Why:** no arrangement a player can make leaves the game unplayable.

## D-052 · 2026-12-27 · Lessons come up as they are needed, and never stop the game *(drafted, awaiting Evan's confirmation)*
**Chose:** 38 short lessons, each on a card beside what it is about, at most one every 30 seconds (10 in a fight, where time stands still) and none during an alarm. It goes when what it is about has gone, and comes back another time. What a player has plainly worked out is never explained. One press turns all of them off, and the help page keeps them.
**Rejected:** a tutorial to play through first; pages that stop time.
**Why:** the first ten minutes should be sailing. Help on the title page shows every lesson, so it gives away what is in the middle.

## D-053 · 2026-12-27 · What stands still on the chart is painted once *(drafted, awaiting Evan's confirmation)*
**Chose:** the sea with its lines, and the land, are each kept as a picture a little larger than the window, which slides along with the ship and is painted again only when the window reaches its side.
**Rejected:** drawing with WebGL, which is a second way to draw everything; drawing less.
**Why:** 60 frames a second leaves 16.7 ms for each. Measured on a late game with 20 boats and 13 fleets, without a graphics card, on the machine this was built on: the usual view takes 3 ms, sailing 4.9, zoomed out 6 and the whole chart 9.3. Nobody has tried it on a 2019 laptop, which is what PRD asks for.

## D-054 · 2026-12-28 · The balance is left as it is until somebody has played it *(drafted, awaiting Evan's confirmation)*
**Chose:** no number changed. A better bot, which goes to war when free land runs out, spends what it has and finishes the hub, plays from a skiff to the epilogue on 2 of 10 planets by day 375: on day 297 (about 20 hours) and day 359 (about 24). A day is four minutes at normal speed, and fights and pages come on top.
**Measured** at day 375 on 10 planets: 7.1 regions on average, from 1 to 14, where the older bot had 5.8. Half of them have 6 regions by day 168, and 6 of 10 get to nine. Three stay poor for good: they never have more than about 200 coin, and spend a third to a half of their time looking for food, while islands they claimed revolt.
**Rejected, for now:** eating less (`CREW.eats` from 0.7 to 0.5), which gave 0.5 regions more, give or take 0.4, and didn't help the three poor ones; smaller tolls (`HAGGLE.toll` from 0.4 to 0.2), which gave nothing. No single number was in the way.
**Why:** which planets are won is largely luck, and one ship hauls everything for this bot. A person may well do better, or worse, and only playing will say.

## D-060 · 2026-12-27 · One zoom, from the deck to the whole disc *(chosen by Evan 2026-12-27)*
**Chose:** a single zoom that runs without a break from close on the ship to the whole disc, by wheel, keys and buttons on screen. Zoomed out, the view can be dragged. M stays as a shortcut to the whole disc.
**Rejected:** leaving the helm alone and adding zoom and dragging to the whole-disc chart only; keeping both views as they were and only adding buttons and a wider range.
**Why:** Evan asked to zoom in and out on the map. The helm zoomed already, between narrow limits, and the whole-disc chart was fixed, so there were two views with a gap between them. One zoom removes the gap, and it gives the island drawings (D-063) a distance at which to be seen. Numbered from 60 so it can't collide with what M8 and the workshop queue are numbering at the same time.

## D-061 · 2026-12-27 · Home has the basics, safely, and islands have more to gather *(chosen by Evan 2026-12-27)*
**Chose:** timber, fibre, ore and a garden on the home island, with a shoal off it. Those sites never notice you and never offer a strange trade, and they hold less than sites elsewhere. Other islands have one to four sites by size, of the seven kinds there already are. Old saves are given the new sites by a migration, as D-012 did for the bigger disc.
**Rejected:** the basics on the four nearest islands, as it was; home's sites as generous as you like, which leaves salvage and glow as the only reasons to sail; home's sites behaving like any other, which puts a strange trade on the doorstep; new raw goods, which would move every recipe and price; one deeper site an island.
**Why:** Evan's words: "They only need to leave their island when they need to expand." It costs the first hour its errand: until now the first weapon meant sailing to four islands, and that trip taught sailing. The balance bot's time to first weapon (T-207) has to be measured again, and so does what a holding makes, since it makes goods out of its sites.

## D-062 · 2026-12-27 · A region's theme decides its look and what is common there *(chosen by Evan 2026-12-27)*
**Chose:** about six themes, one to each outer region, picked by the seed and weighted by ring. A theme sets the wash of colour, the drawings and which sites are likely.
**Rejected:** themes that change only the look; one theme a ring.
**Why:** a theme that also says what a region is good for makes the chart worth reading before you anchor, which is the third design pillar. It costs some evenness: a planet can deal a player a home region short of something, so home's own sites (D-061) have to cover the basics whatever the theme.

## D-063 · 2026-12-27 · Illustrations are drawn in code, in ink and wash *(chosen by Evan 2026-12-27)*
**Chose:** small inked drawings with a light wash of colour that changes by theme, drawn by the chart's own code.
**Rejected:** line only, like the rest of the chart; image files.
**Why:** it keeps PRD §12 (no sprite sheets) and D-004, scales with the new zoom, and needs no artist or licence. Image files would be richer, and somebody would have to supply them. Every drawing is one more thing to draw each frame, so T-607's 8 ms is measured again (T-H04).

## D-064 · 2026-12-27 · Home climbs levels; every building is drawn *(chosen by Evan 2026-12-27)*
**Chose:** five levels for the home harbour, each costing goods and days. Between them they bring richer home sites, a market at home, a second and third workshop bench and a shipyard for the big hulls. Home starts with what it has today. Buildings on any island you hold are drawn on the island, and the harbour screen opens with a larger picture of the place.
**Rejected:** the same ladder on every island you hold, which is more to build and to balance against stability and supply; pictures of what exists already, with no new rules; showing the settlement on the chart only, or in the harbour screen only.
**Why:** Evan wants the player to see a settlement being built up. A ladder at home gives the goods from home's sites somewhere to go before there is an empire to spend them on.

## D-065 · 2026-12-27 · The order of the levels, and no buildings at home *(drafted 2026-12-27, confirmed by Evan 2026-12-28)*
**Chose:** Landing, Jetty (richer sites), Harbour (market), Port (second bench), Great Port (shipyard and third bench), with home's sites a little richer at every level. Home doesn't take the six buildings of a holding.
**Rejected:** letting home take the six buildings as well, which is what the option Evan picked said. Home's stores are unlimited and it is never raided or neglected, so the storehouse, fort, harbour, workshop and meeting hall would do nothing there; only the shipyard would, and the last level brings it.
**Why:** five buildings that cost goods and change nothing would be a trap. The order puts the cheapest help first and the shipyard last, so the big hulls still come late. Evan chose the four things the levels bring; which level brings which is Claude's draft.

## D-066 · 2026-12-27 · The crew swears and the officials don't *(chosen by Evan 2026-12-27)*
**Chose:** the game's words and names use the Personal/Raw register of `VOICE.md`, with full profanity and no slurs, for the people who work the sea: crew, captains, pirates and the ship's log. Officials, notices and the machine keep the deadpan. Buttons, keys and warnings stay plain. A place keeps its official name on the chart and gets a second one, the crew's, for the log and for talk. Literary references are to writers and songs of the disc, made up and kept in one list. Project documents stay in the Professional register and commits in the Code register.
**Rejected:** crude throughout, which drops the straight-face pillar; a crude narrator with every character left as written; mild language, or crude without swearing; references to real writers, which would break PRD §10; crude names printed on the chart, or for people and ships only; rewriting every content file at once, before Evan has seen a sample.
**Why:** Evan wants the content in the crude, colloquial side of his own voice. Keeping the officials stiff costs nothing already written for the Bureau and gives the swearing something to push against. It does mean a public repository, and later a public address, with the language in full; Evan chose that knowing where it would be shown. Text written on other branches in the old tone has to be brought over (T-V06).

## D-067 · 2026-12-27 · A new boat waits clear of home's sites *(drafted 2026-12-27, confirmed by Evan 2026-12-28)*
**Chose:** a boat put beside an island, at the start of a game or after losing a ship, is moored on a side with no place to work in reach, leaning downwind if it can. A new game opens on the home card, and the sites are a short sail round the player's own coast.
**Rejected:** leaving the berth where the wind put it, which opened about half of all planets beside a home site, with the brief card in place of the home card; opening every game beside the timber stand, so the first load takes no sailing at all.
**Why:** every game should open the same way, and the opening hint has to be true on every planet. Starting beside the timber would be the fastest start there is, and it would make the home card something a new player has to go looking for. Evan asked for a start that needs no leaving home, which both give.


## D-068 · 2026-12-27 · A richer home site is a bigger one, and home's market trades with the hold *(drafted 2026-12-27, confirmed by Evan 2026-12-28)*
**Chose:** a level makes each of home's five sites hold more by the level's number (1.5 at the jetty, 2.5 at the great port), the shoal included. What grows back in a day rises by the same number, since a site recovers a share of what it holds; filling from bare still takes the same days. Home's market, from the third level, buys and sells against the ship's hold as a free port's does, and home is never listed among the ports.
**Rejected:** raising the rate of recovery as well, which would multiply the two (over six times the goods a day at the top); a market that trades straight out of home's stores, which would turn the unlimited stores into unlimited money; making home a free port, which would let it be claimed, assaulted and counted by the powers.
**Why:** one number a level is easier to tune and to explain than two that multiply. Trading from the hold keeps a cargo's size as the limit on a trade, as it is everywhere else.

## D-069 · 2026-12-27 · What the rules review changed *(drafted 2026-12-27, confirmed by Evan 2026-12-28)*
**Chose:** three changes from the review of the rules (T-H20). Home's market trades no salvage and no glow. An old save's islands that the player holds keep exactly the sites they had; every other island gains its new ones. A crew name is never the chart name of another place on the same planet.
**Rejected:** a market at home with a free port's full stock, which let all five levels be built without leaving the anchorage, since the last two need salvage and glow; giving held islands their new sites too, which cut the share of an island that is garden and left outposts in old saves hungry on the day they were opened; leaving the names to chance, which gave about one planet in ten an island whose crew name was another island's chart name.
**Why:** PRD §5 says of home that "volume, salvage and glow are elsewhere", and the harbour's later levels are meant to send the player out. Opening a save should never cost the player something they had built. A name in the log has to point at one island.

## D-070 · 2026-12-28 · How Home Waters and the Edge were joined *(drafted, awaiting Evan's confirmation)*
**Chose:** five choices made while merging `main`, with M8 and M9 in it, into Home Waters. Home Waters is save version 10, after M8's 8 and M9's 9. "Back to the ship" is `R`, because M8 gave `B` to feeding whatever is alongside. A new planet's land is exactly where M8 puts it: landmarks and continents make room among the older scatter of sites, which is then thrown away, and the sites of Home Waters are placed on the land as it ends up. News of a regional office names its region as any other news does: as the chart does in a warning, which an office shutting is, and as the crew does in the log. The islands screen, where offices are opened, uses the chart's names. An office is drawn in a settlement like any other building.
**Rejected:** moving M8's feed key instead, which Evan has already played; placing landmarks before any site exists, which is simpler and gave continents more room, and so put the land of every seed somewhere M8's tests and Evan's M8 planets had not seen; placing the new sites first and letting a continent push them about, which left sites closer together than the rules allow on 44 of 60 planets; a rule of their own for the names in an office's news.
**Why:** the two branches each changed how a planet is made, what a save holds and what the keys do, and neither knew of the other. Where they met, the one Evan has played keeps what it had, and Home Waters fits round it.

## D-071 · 2026-12-28 · One planet, the same for everybody *(chosen by Evan 2026-12-28)*
**Chose:** a single planet for now. It is one of the generator's planets, picked by Evan from six and frozen; story places are added by hand. Luck still differs from one new game to the next.
**Rejected:** a planet for every name, which is what PRD §14 chose on 2026-12-26 and this reverses; a planet drawn by hand from the start; identical luck as well.
**Why:** Evan: "Everybody plays the same planet for now because we're going to work on building a story as we go." A story needs places that are where it says they are. Cost: a second game holds no new geography, and the balance is now the balance of one map.
**Follows from it** *(drafted)*: the generator stays, as the tool that made the planet and for tests and bots. Saves of other planets keep opening. The "Planet name" box goes from the title screen once the planet is picked.

## D-072 · 2026-12-28 · What drives a ship is fitted to its hull *(chosen by Evan 2026-12-28)*
**Chose:** five kinds of power (sail, steam, solar, diesel, nuclear) that fit any of the six hulls. A new game starts with a skiff of the player's choice: sail, steam or solar. Diesel and nuclear are earned.
**Rejected:** separate lines of boats for each kind; power tied to size, with diesel only on a brig and nuclear only on a leviathan; diesel and nuclear for sale from the start, or taken from the other powers first.
**Why:** the six sizes are built, balanced and drawn. A second axis makes thirty ships out of five new things, and three ways to start.

## D-073 · 2026-12-28 · Coal, oil and a battery *(chosen by Evan 2026-12-28)*
**Chose:** steam burns coal, a new good, and timber at about half the distance. Diesel burns oil, a new good found toward the rim. Nuclear needs a part from a relic or the hub and then no fuel. Solar charges a battery in sunlight and runs on it for some hours of night or cloud.
**Rejected:** timber as the only fuel; coal as the only fuel; a solar boat that stops when the light goes; night not counting against solar.
**Why:** each kind should be limited by something the player can see and plan round, and none should strand a new player beside home.

## D-074 · 2026-12-28 · Weather that can be seen coming *(chosen by Evan 2026-12-28)*
**Chose:** cloud and storms of several strengths cross the planet as moving systems, visible ahead of time. Storms rip the sails of a sailing boat that isn't anchored and stop a solar one; engines go slower and burn more; the strongest storms hurt the hull of anything under way. Anchoring weathers all of it, and the player can wait it out: the clock skips ahead and stops if something happens.
**Rejected:** engines untouched below the strongest storms; engines at the same risk as sail; waiting by the 4× speed alone; a jump straight to the end of the weather.
**Why:** sunlight has to vary for solar to mean anything, and Evan asked that the player "be able to see them coming to avoid them".

## D-075 · 2026-12-28 · Deep water, in bands by hull *(chosen by Evan 2026-12-28)*
**Chose:** shallows round each cluster of islands for any boat, deeper water between clusters for a sloop or bigger, open ocean for a frigate or bigger. A boat too small is slowed and its hull wears while it stays.
**Rejected:** a wall the helm won't cross; a crew that refuses; one line between shallow and deep; the region borders as the deep water.
**Why:** Evan wants players held to "their home cluster of islands until they level up and get a bigger boat". Wear is a rule the game already has at the rim, and it leaves a narrow strait as a gamble. Cost: the generator has to make clusters and depths before the planet is picked (D-071), and the rim is no longer in a skiff's reach.

## D-076 · 2026-12-28 · Two kinds of experience *(chosen by Evan 2026-12-28)*
**Chose:** a level for the player, earned by everything they do, and a level for each ship's crew, earned by that ship and lost with it. The player's level allows bigger hulls and better power, raises the number of captains and islands, and gives a pick of one of two small perks.
**Rejected:** the player's level alone; ships' levels alone.
**Why:** Evan chose all four things a level could open. Cost: the most to balance and to show of the three, and hulls now have three gates (coin, a yard, a level).

## D-077 · 2026-12-28 · Versions by semver *(chosen by Evan 2026-12-28)*
**Chose:** each milestone so far is a minor version, so `main` is 0.10.0 (M1 to M9, then Home Waters). Fixes are patches, 1.0.0 is the launch. The number shows on the title screen and in the menu and is written into each save.
**Rejected:** 0.11.0, counting M0; 0.9.0, with side tracks as patches.
**Why:** on 2026-12-28 Evan played a build without Home Waters in it and had no way to tell.

## D-078 · 2026-12-28 · One workshop, one queue *(chosen by Evan 2026-12-28)*
**Chose:** the workshop, the shipyard, home's improvements and the stores become one screen. Recipes are on the left under tabs, with boats and improvements as two of the tabs, and a single queue is on the right. Items are made in order, one at a time. A recipe can be queued many times; the queue's room goes by the player's level, and an item takes room by how much of a thing it is. Goods are taken when an item is queued. An item not yet started can be moved, or taken off for all it cost. Only recipes of the player's level and the next are listed.
**Rejected:** a shared list with the bench, the slip and the builders each working at once, as they do today; a queue for each tab; no taking off, which is how the earlier queue was written; paying as each item starts, which stalls the queue when the stores run short at sea; a summary of the stores in place of the panel.
**Why:** Evan's layout, and his answers to what it left open. Cost: a hull or a harbour level now holds up the muskets behind it, where before all three could be in hand. Benches from home's later levels (T-H22) are the way round that.
**Replaces** the queue drafted on 2026-12-27 in `.worktrees/queue`, which was never committed and is six milestones behind `main`. Its decisions were numbered D-045 and D-046, numbers that M7 and M8 have since used for other things.

## D-079 · 2026-12-28 · The player's level comes first *(chosen by Evan 2026-12-28)*
**Chose:** build the player's experience and level now, with the workshop, ahead of M10 and M11. Perks, each crew's experience and the gate on diesel and nuclear stay in M12.
**Rejected:** home's harbour level as a stand-in until M12, which sets every number twice; a queue of fixed size with every recipe shown.
**Why:** the queue's room and the recipes on offer both go by level (D-078). Cost: hulls are gated by level from now on, before deep water gives the gate its reason.

## D-080 · 2026-12-28 · Test games are ordinary games that never run short *(asked for by Evan 2026-12-27; carried over at his word 2026-12-28)*
**Chose:** a mark on the game itself. Coin and the stores at home are topped up after every order, nothing takes goods, and the crew doesn't eat. Everything else goes by the rules. They have their own save. The dev server offers them, and so does any copy of the game with `?test` on its address.
**Rejected:** a switch for the real game, which one slip would spoil; filling every island's stores, after which nothing could go wrong there to be tested; a separate build.
**Why:** Evan asked for a quick way to try things. This is the text drafted with the earlier queue work, which never reached `main`.

## D-081 · 2026-12-29 · What is made keeps its place until it is collected *(drafted; Evan to confirm)*
**Chose:** at home, goods and gear that are made wait for the ship and keep their spaces on the queue until they are handed over. At an island of yours they go straight into its stores. A hull keeps its spaces until it is launched, and only then is it a ship laid up.
**Rejected:** freeing the space the moment a thing is made, which lets a full queue be refilled behind a pile nobody has collected; putting home's goods into home's stores unasked, which would fill the stores without the player's say.
**Why:** the queue's room is the limit Evan asked for ("the total number of queued items is limited by the character's experience"), and a limit that empties itself while the player is away is no limit. Cost: a player who stays at sea finds home's queue full of finished work, and has to come back for it.

## D-082 · 2026-12-29 · Taking off gives everything back, or is refused *(drafted; Evan to confirm)*
**Chose:** an item not yet in hand can be taken off for all it cost. The goods go back to the stores of the place it was queued at, what won't fit there goes into the hold, and if neither has room the take-off is refused. An item in hand can only be abandoned, for nothing.
**Rejected:** giving back what fits and losing the rest; a part refund for work in hand, which needs a rule for every recipe; no abandoning, which leaves a mistake blocking the bench for days.
**Why:** Evan chose "pay when queued, refund if removed". A refund that can quietly lose goods would make taking off a gamble. Cost: with full stores and a full hold the player has to make room first, and is told so.

## D-083 · 2026-12-29 · Building goes by level; buying and capturing don't *(drafted; Evan to confirm)*
**Chose:** a level is needed to build a hull, to make a recipe and to raise home. A ship bought at a port or taken in a fight needs no level, and a game from before levels keeps every ship and fitting it has.
**Rejected:** a level to command a hull, however it was come by, which would take ships away from old saves and make a prize unusable.
**Why:** D-079 gates what the workshop makes. Cost: coin and a good fight are a way round the gate until deep water (M10) and power (M12) give hulls their other limits.

## D-084 · 2026-12-29 · A new level stops the clock with a card *(drafted; Evan to confirm)*
**Chose:** a level reached is told by a card that holds the clock until it is put away, saying the level, the queue's new room and what it opens. It waits behind a fight, a meeting, a tale or an open screen, and several levels at once are one card. The line in the log stays.
**Rejected:** the log line alone, which is missed; a notice that fades, which can't be read at 200% text in the time it shows.
**Why:** a level changes what the workshop offers, so the player should learn it when it happens. Cost: one more thing that stops the sea, about a dozen times a game.

## D-085 · 2026-12-29 · Where the old pages' other things went *(drafted; Evan to confirm)*
**Chose:** with Stores, Shipyard and Home folded into the Workshop page, the ships laid up at a place, with changing to one and selling one, are a section of the Ship page; home's regional office is under the Workshop's Home tab; the table comparing hulls is folded under each hull on the Boats tab. Recipes are queued and reordered by buttons, not by dragging.
**Rejected:** keeping a Shipyard page for laid-up ships alone; dragging items to reorder, which needs a second way for the keyboard anyway.
**Why:** Evan asked for the shipyard and the improvements to be tabs of the workshop and named Crew as the page to keep. Cost: the office is one tab deeper than it was.

## D-086 · 2026-12-29 · What a test game waives, and how it is told apart *(drafted; Evan to confirm)*
**Chose:** in a test game coin and home's stores are kept at 100,000 coin and 999 of each good at least, anything that asks a price in goods takes none, and the player's crew doesn't eat. Goods the player moves, sells or loses are real, coin prices are charged, and time, the queue's room, benches, level gates, hold room, fights, wear and the rim all go by the rules. Its menu has a button that goes up one level a press. There is one test game, kept under its own keys, never in one of the five places; its file is a record and opens nowhere. A red "Test game" tab hangs from the top edge over every screen.
**Rejected:** waiving levels, which leaves nothing of the workshop's gates to try; a label in the HUD, which a fight and an open page hide; a band across the top in test games, which gives room for bigger words but makes a test game's layout differ from the real one's; opening a test game's file, which is one more door between the two kinds of game.
**Why:** D-080 says "everything else goes by the rules", and the point is to try the real game quickly. Cost: the tab is small at the usual size of text, because no deeper strip is clear on every screen; and a save file edited by hand can still be opened as a real game, which nothing short of signing it would stop.

## D-090 · 2026-12-28 · Hills are worked out, not saved *(drafted, awaiting Evan's confirmation)*
**Chose:** each island's height comes from its number, its coast and its region's theme, by the same sum every time, in feet, with 20 to a contour. It is worked out the first time an island is near enough to show. The whole disc draws no contours. Hachures and the summit's number give way to known sites and settlements; contours give way only to sites. Small landmark islands and the named continents get no number.
**Rejected:** saving a height map with the planet, which would grow every save and need a new version for a drawing; working out every island as the game opens, which took a third of a second or more.
**Why:** nothing in the rules asks how high a hill is, so it can be a drawing. If something ever does, the same function answers. Cost: the first sight of a continent draws one slow frame.

## D-091 · 2026-12-28 · The paper is drawn once, and goes away for contrast *(drafted, awaiting Evan's confirmation)*
**Chose:** burnt edges and stains made in code as SVG when the game opens, then used by the stylesheet like any picture. A card's stains come from its name, so it always looks the same. The darkest stain behind words is lighter than the old card colour, and the burn stays where words never go. "Stronger patterns", or a computer set to more contrast, brings back the old plain cards. Cards at sea are now solid, where they were 93%.
**Rejected:** painting it pixel by pixel, which took about 230 ms at the start; image files, which are more to load and can't follow the palette; a filter over each card, which costs time on every frame.
**Why:** it is the look Evan asked for, and no word is harder to read for it. Cost: cards are 6 px bigger each way, and a new card has to ask for its paper by name.

## D-092 · 2026-12-28 · Boats are drawn from their state, by one drawing *(drafted, awaiting Evan's confirmation)*
**Chose:** one drawing for the chart and the battle map, made from the ship as she is: hull, sails to the wind, holes, cargo, guns and what drives her. Far out it falls back to an outline. Whose she is still shows by hull and sail colour. The leviathan is an animal with a deck on its back. Smoke goes by the game's clock, and stops when motion is off.
**Rejected:** pictures drawn once for each hull, which can't show a hole or a full hold; more detail on the battle map, where it was noise at that size.
**Why:** what Evan asked for is a ship that looks like what has happened to her. Cost: more drawing close in, still to be measured on a quiet machine (T-L04).

## D-093 · 2026-12-28 · The sea is moved by part of a pixel *(drafted, awaiting Evan's confirmation; amends D-053)*
**Chose:** draw everything by whole pixels as before, then move the finished picture by the part of a pixel that is left. When the ship stops, one sharp frame is painted right where it is.
**Rejected:** drawing the kept pictures at parts of a pixel, which cost about 4 ms a layer and still had the names stepping; leaving it, which is the judder Evan saw.
**Why:** at low speed the sea stood still for four frames and then jumped. Now every step is the same to within a twentieth of a pixel. Cost: thin lines are a little soft while she moves.

## D-094 · 2026-12-29 · Storms are made at the rim, and an anchor is safe *(drafted, awaiting Evan's confirmation)*
**Chose:** weather is made mostly near the rim, drifts in on the planet's own wind and wears out, from a generator of its own in the save. A storm is told about 25 seconds ahead, and at anchor it does nothing. Under way it rips sails, less with them taken in and half as much with storm canvas; only the worst hurts a hull, and never below 25 points. Engines are slowed, and solar stops. The wait at anchor runs the clock at 16 times, for storms only, and isn't saved.
**Rejected:** damage at anchor, which would leave nothing to do but be lucky; a storm that can sink a ship outright; weather that follows the wind the player has changed with the bellows, which would let them park a storm on somebody.
**Why:** a storm should be a decision: anchor and wait, go round, or push on and pay. Measured at a point: one every other day in the middle and at the rim, one in three days near home and mostly weak. Cost: a ship left to it at 25 points of hull leaks, and the leak can still sink it; the game stops the fast clock and says so.

## D-095 · 2026-12-29 · All the weather shows on the world view *(drafted, awaiting Evan's confirmation)*
**Chose:** the world view shows every storm and cloud on the planet, over water nobody has charted too. A storm's strength is told by its hatching, rain and feathers, never by colour alone. Lightning is one small bolt, never a flash of the screen, and rain falls at the same pace whatever speed the game goes at.
**Rejected:** showing weather only over charted water, since the chart knows which islands have been seen but not which sea has; a whirl that turns, which cost about 2 ms a frame.
**Why:** a storm that can be seen coming can be planned round. Cost: a storm over the whole screen added about 2 ms a frame on a busy machine, and has yet to be timed on a quiet one (T-L04).

## D-096 · 2026-12-29 · Depth is worked out from the land, and home is a cluster a skiff can't leave *(drafted, awaiting Evan's confirmation)*
**Chose:** the sea has three bands, shallow, deep and ocean, worked out from the islands rather than saved. Each region's islands sit in one cluster with shallows between them. A skiff and a cutter belong in the shallows, a sloop and a brig in deep water too, a frigate and a leviathan anywhere. Out of its depth a hull is slowed to a half, or a third in the ocean, and wears; one that dashes 1,200 across deep water arrives with about half its hull, and one that tries for the next cluster but one sinks. Captains, convoys and other boats keep to water they can sail. Changing into a hull that can't get home is allowed, and said first. Whether a planet has depths is saved with it, and a game begun before there were any keeps the sea it had. People name places the ship can reach first, and say which hull it takes to get to any other.
**Rejected:** deep water in old games, where a ship already far from home could be stranded; saving the depths, which would go stale if the land changed; a wall that a small ship can't cross at all, which would take away the dash.
**Why:** a bigger hull should open the planet up. A bot now climbs from skiff to sloop in about 1.4 hours, against 2 before, with nothing sunk. Costs: new planets are laid out differently from old ones of the same name, a skiff meets fewer fights, and a skiff can no longer reach the rim. A dash that gets across may have no way back but losing the ship, which puts the player home.

## D-097 · 2026-12-29 · Engines ignore the wind and pay for it in fuel, or in daylight *(drafted, awaiting Evan's confirmation)*
**Chose:** steam runs at about two thirds of a hull's best speed whatever the wind, and burns coal, or timber at half the distance. Solar is a little slower, burns nothing, and has about five hours of battery after dark; it stops dead in a storm. Diesel is faster, wants oil and level 5; nuclear burns nothing, wants level 8 and a part from a relic or the machine. Refits go on the workshop's queue. Out of fuel, the crew rows. In a fight an engine pays the same two moves for every hex, whatever the wind. Any harbour can change one of the three starting drives for another; diesel and nuclear need a shipyard, and every new hull comes under sail. A refit is for the ship it was ordered for, and waits for that ship. A steam skiff starts with 4 coal, so that all three starts reach a first weapon and a cutter within about a sixth of each other.
**Rejected:** headwinds that slow an engine, which would give up the one thing it is for; slowing steam to match the others, which made it slower than solar before the times met; fuel for captains' and other boats, which the player could neither see nor help.
**Why:** each start should have a bad day that the others don't: sail in a headwind, steam far from fuel, solar at night and in storms. Measured on the one planet, ten games each: steam and solar are about a quarter faster to a first weapon, some four minutes, and within 7% by the cutter. Cost: in a fight between equals an engine beats sail about three times in five.

## D-098 · 2026-12-29 · A level gives room and a small choice; a crew's standing goes down with its ship *(drafted, awaiting Evan's confirmation)*
**Chose:** each level from the second offers one of two small perks, for good, in force aboard whatever the player sails; it also raises how many captains can be hired (2 at the start, 8 at level 9) and how many islands sit comfortably (6 at first, and 2 more a level), past which the islands grow restless. Each ship's crew has a standing of its own, earned by distance, fights and storms, thinned when hands are lost, and gone if the ship is. The record is on I. A fight that is won never leaves a crew knowing less; one that is lost or run from does, and a drop is told in the log. Moving into a beaten ship starts the crew again as green, and the page says so first.
**Rejected:** a tree of perks, which asks for a plan before the player knows the game; perks for captains' ships, which would double each choice; a flat ban on more islands, where a cost says the same and leaves the choice; one standing for the whole fleet, which nothing could put at risk.
**Why:** a level should be wanted, and a seasoned ship should be hated to lose. Cost: pirates come out stronger for a better crew, so part of what is gained is met. Levels run far ahead of money for a player who claims islands, and up to three hours behind it for a trader who wants the largest hull. A table that mends the second is measured and waits for Evan's word on the pace (T-W09).

## D-099 · 2026-12-29 · The chart shows every shelf from the start *(drafted, awaiting Evan's confirmation)*
**Chose:** the deep and the ocean are each drawn darker, on both views, with a line where the bottom falls away: strokes on the deep side, sand on the shallow side. An edge the ship can't cross is heavy and says so in words, until it has a hull that can. All of it shows from the first day, charted or not, though never what is on it.
**Rejected:** hiding a shelf until its region is found, which leaves a new player with a warning and no reason; colour alone, which some players can't tell apart; the exact line of the rule, which is jagged, so the drawn one can be up to 50 units off.
**Why:** a limit the player can see is a goal, and one they can't is a trap. Cost: the world view gives away roughly where the islands are, and zooming out to it takes about half as long again to draw.

## D-100 · 2026-12-29 · The planet is Brim Adjacent Again *(chosen by Claude at Evan's word; Evan's to change)*
**Chose:** of 512 names tried, 156 passed every limit and six were measured by bot. This one has all seven kinds of site around home, coal included, two free ports and a wreck in sight of a coast; the nearest power is 8,000 off; and a sloop can reach a continent. Home's cluster has no landmark, which leaves room for a story.
**Rejected:** Gasket Secundus Proper, a close second with wider gaps and the best campaign, because the Bureau is next door and three islands at home are called Nearer; Plughole Minor Pending, the funniest name, because coal is 5,500 away; Colander Proper Again, whose one wreck at home a player could miss, and without it there is no first weapon.
**Why:** the first hour is what every player sees. Evan has said he isn't attached to any planet yet, so the name that is shown is one line, apart from the map. Cost: three words are a mouthful, and no bot reached the hub on any of the six in 80 days.

## D-101 · 2026-12-29 · The planet is kept as data, and only luck differs *(drafted, awaiting Evan's confirmation)*
**Chose:** land, names, places to work, ports, landmarks, hazards, winds, home and where the powers start are the same in every game. Weather, traffic, news, prices, fights, events, the powers' tempers and ships' names go by a luck of its own that each game is given. A save holds a mark for the planet and that luck. Saved games are told apart by the ship's name, since the planet's is always the same. A story place is a line in a list, by the name of an island or a point at sea, and shows in new games only.
**Rejected:** making the planet from its name each time, which would change it whenever the generator does; winds by luck, which would make the way home a different lesson each time; keeping the name box for those who want another planet.
**Why:** a planet everybody shares can be talked about, and can hold a story. Cost: 42 kB more to download, and renaming the planet renames it in games already begun.

## D-102 · 2026-12-29 · Notices stop above the ship *(drafted, awaiting Evan's confirmation)*
**Chose:** the stack of notices ends above the middle of the screen, whatever its size, and scrolls past that. The urgent ones come first, then the newest. A storm that is on both the sails and the hull says so once.
**Rejected:** fewer notices, which would lose a fact; a stack at the side, where the cards are; letting it cover the ship, which it did for 18 seconds in the worst storms, with a coast ahead.
**Why:** a warning that hides the thing it warns of is no warning. Cost: on a small screen the end of an envoy's card is below the fold, though its keys still work.

## D-103 · 2026-12-30 · Pick a drive at home *(Evan's rule, balance drafted for play)*

Amends D-072 and D-097. Start afloat at home. The first sail, steam or solar fitting is free.
Steam comes with four coal. A second skiff costs 60, 120 or 150 coin respectively and waits
for you to change ships. This gives an immediate purchase alongside the slower material
refits and hull orders. Existing saves keep their drive and stock. Only new voyages get the
extra seam, so existing site numbers and work in progress stay intact.

Steam has eight fuel places shared between coal and timber. Fuel already aboard keeps its
place. The rest uses ordinary cargo space by weight. Keep a count of reserved timber so a
later delivery of lighter coal can't turn an earlier timber load into excess cargo.

## D-104 · 2026-12-30 · Making way near land *(Evan's rule)*

Within landing range, cap speed at the helm's existing half setting (55%). Keep the helm
order so it resumes offshore. The pilot still needs enough way to turn upwind. At sea
refuse a full-ahead hail until level 3, giving the player a reason to learn the throttle.

## D-105 · 2026-12-30 · Collection rounds *(drafted for play)*

A shelf holds 90 units at home and 30 on a holding, or 90 with a storehouse. Each additional
warehouse costs 80 coin and adds 60 per good. Test games have room for their extra starting
stock. Preserve overfull old shelves and block deposits until there is space. Show the fullest
shelf on the chart because an average can hide a stopped collector.

A collector costs 40 coin per known shore site. It moves up to four units a day from the site
into local stores. It shares the site's stock and recovery with hand gathering. A captain's
supply run can name goods instead of guessing shortages. Start with one good each way, with
the return optional. Add a place on each leg at levels 4 and 7. Split space among selected
goods, then fill spare room in the order given. This keeps crew, travel time and losses in
the existing simulation.

## D-106 · 2026-12-30 · Fresh wrecks *(drafted for play)*

Storm damage can sink an exposed NPC ship. Keep the protection for the player's own ships
and captains. Mark the loss with a circled cross for two days or until the three units of
salvage are gone. Keep up to 200 recent losses separately so they can expire without
renumbering permanent wreck sites.

## D-107 · 2026-12-30 · A farm on a coal island *(Evan's rule, balance drafted for play)*

A site collector costs 40 coin and can draw four units a day from its site. A farm,
woodlot, flax field, prospector's shaft or charcoal kiln costs 60 coin and supplies one
unit a day independently. Allow one of each per island in the home region, even beside
a matching natural site. Both use the same shelf and forgo production when it fills.

This makes an outpost more self-sufficient while giving a naturally well-supplied island
a reason to trade. Keeping oil, glow, salvage and manufactured goods out of this list
preserves the trips and recipes that provide them. Save version 16 accepts the existing
site orders unchanged and also records facilities that name a good.

## D-108 · 2026-12-30 · The Reasonable Sea on paper *(drafted for play)*

Keep the engraved sea beast and compass in open water within the home region. Let them
move to a new gap when discoveries need the space. A fixed plate would be cheaper, but
could cover a site or give an unseen island away. Leave small ornament off the world view.
Use the same village drawing ashore and on the chart so purchases are visible immediately.
On the chart, place it uphill of the flag to keep the landing prompt clear. The curls above
chimneys and the windmill sails follow game time and stand still with reduced motion.

## D-109 · 2026-12-30 · Orders at home *(Evan's rules, local hire drafted for play)*

Offer one active local hire from the first claim. **Assign route** quotes the existing sign-on
price, crew shortfall and wage before hiring. The home captain has the loyal habit for now
and counts toward the existing limit. This brings shipping forward while preserving the
incentive to visit other harbours to expand a fleet.

Separate an island's desired stock from the number to drop on every visit. Each repeating
call names one delivery and optionally one pickup. Load in call order within hold limits,
reserve provisions for sailing and keep pickups for the loading port. This can favour early
calls on an undersupplied run. The automatic run remains available.

A workshop order interrupts one loop. Recheck the shortfall at both ends and spend only
local stock to start the normal construction timer. Spare materials come back. Starting work
ends the order and frees the ship for the loop, or it waits back at home. The example cost
is eight planks and four metal, taken from the workshop recipe.

## D-110 · 2026-12-30 · Steering ships on the chart *(Evan's rules, arrival distance drafted)*

In home waters a single click orders half ahead and a double-click orders full ahead.
Select a ship first so panning and ordinary clicks stay harmless. Keep the inshore speed
limit. Use the sailing pilot and approach clicked land from the water. Try a 42-unit arrival
radius. Direct orders suspend the captain's voyage clock until explicit resumption. This
keeps the captain from delivering cargo while the player sails the ship elsewhere. Save 17
records the diversion, calls, pickups and interrupted loop. Older saves start without these.

## D-111 · 2026-12-30 · Local shores and the chart *(drafted for play)*

Use the existing Calm stage for safe harvesting on claimed shores. As at home, remove both
danger and the chance of rare finds there. Elsewhere in the Reasonable Sea, ordinary sites
take 24 normal loads to reach their limit and rich sites retain 40. After the warning and
grace load, try a 10% strike chance per risky load, certain at the limit. Keep the outer
regions unchanged. Leave the sea serpent and compass clear of the new left-hand instruments
where possible. Narrow layouts keep their split so text remains usable.

## D-112 · 2026-12-30 · Two local games *(Evan's choice)*

Dev on localhost:5173 reloads the working tree. Local production on localhost:4173 serves
a pinned copy from .play/published, independent of ordinary builds and tests. First pin the
last pre-fleet game with save version 16. Only an explicit local promotion switches the
entry page. Keeping assets from earlier promotions takes disk space but protects open games.
Browser saves are separate by origin. Export a file to move from the older build to dev.

## D-113 · 2026-12-30 · Working a site from the chart *(draft)*

Show a ship's live itinerary on selection. Leave route editing in port to keep the chart
small. A resource click diverts that ship and suspends its loop like any other map order.
Evan chose a persistent warning and a stop button over automatic recall. An empty site,
a closure or a full hold pauses gathering until the problem clears. The ship stays put.
Save version 18 keeps the targeted site and progress. Version 17 courses stay ordinary
waypoints. The fleet build is the current local stable game.

## D-114 · 2026-12-30 · One local game library *(Evan's choice, implementation drafted)*

Supersedes the separate saves in D-112. Evan chose shared progress with a warning before
stable saves over dev progress. Keep games in the browser. Both pages run under port 4173
so they share the existing slot ownership check. Dev still loads live code from 5173.
Shared dev play requires the stable server. Stable remains independent of dev. The dev
entry copies old saves to free places, leaving originals in place for recovery.

The fleet pin can read version 18. Keep dev harvest orders attached to their original
course when saving, but park those ships during stable play. Cancelling or replacing a
course also drops the suspended order. Show the release and build label together so
players can check which controls are available even when the version is the same.

## D-115 · 2026-12-30 · Island commands and trade *(Evan's choices, tuning drafted)*

Keep the anchoring and garrison rules. Draw outstanding supplies from home so a short
hold does not mean a second trip. Each island sends a crew and skiff once. Count claims
already held in old games as granted to avoid a surprise fleet and wage bill. Keep these
ships outside the paid hiring limit. Their wages and loyalty still matter. Use a separate
seed for names so a muster cannot change the weather or the next encounter.

Use a repeating sale and optional purchase at a known market. A per-visit ceiling keeps
the captain from spending the entire purse. Reserve food and check depot room before
buying. Keep shortages, levels and prices under the ordinary trading rules.

## D-116 · 2026-12-30 · Direct command on the chart *(draft)*

Keep selection in the sea screen so an encounter or port visit cannot clear it.
Separate selection from the route card. Resuming orders folds the card and leaves
the ship selected. Clicking a different owned ship switches command. A foreign sail
is a moving destination. Use the pursuing vessel's position to check hail range.
Show the current leg separately from the complete circuit so a return crossing
can be read even when the stop list contains only the outbound destination.

Use the same register in a port and afloat. Keep the whole cargo ledger at the port,
with the five essential gauges per ship always available at sea. Fit complete event
cards above the route controls and queue the rest so the stack never needs scrolling.

## D-117 · 2026-12-30 · Save compatibility on the fleet pin *(draft)*

Use the committed fleet sources at 2315643 with the current save reader, build label
and order parking. Building the live branch with the previous interface alone would
change simulation rules in stable. The separate build costs some bundle size and
requires the pinned commit locally. Do not replace the served page until it builds.
Pause independent trading in stable. A crossing already in progress can end without
a sale. Park pursuit like harvesting. End a relayed conversation so a distant ship
cannot exchange cargo with the flagship.

## D-118 · 2026-12-30 · Pay for island crews *(Evan's choice)*

Amends D-115. A first claim provides a staffed skiff whether the player needs it
immediately or not. Charging from that moment consumed most of a small island's
earnings. Its island now pays between orders. Active work still has a cost, including
an assigned harvest waiting for stock. Pausing a route and stopping at a waypoint
returns the wage to the island. Arrears remain the player's responsibility.

## D-119 · 2026-12-30 · Build versions *(Evan's choice, mechanics drafted)*

Replace milestone numbering in D-077 with a patch for each new development commit
after 746d0e5. Read first-parent history so merging a side branch counts once.
Derive the build version at startup and build time. Editing package.json for each
commit would require a hook in every clone and invite conflicts on parallel branches.

Number merged PRs in main's history after PR #18 at ca73140. Failed checks leave a gap.
An older retry keeps its number and cannot displace a newer passing release.
The package baseline stays at 0.12.0. Save format 19 is independent of the release.

## D-120 · 2026-12-30 · Stable follows CI tags *(Evan's choice, implementation drafted)*

The local main branch was at PR #2 when the update process started. Origin was at
PR #18. Count only PRs merged after the latter, starting at 0.13.0.

Keep stable local. CI tags the tested main commit only after both jobs pass. The
server checks origin once a minute using separate Git refs. It stages the exact
tagged sources with the local build tools and guards against lockfile differences.
This avoids a hosted site, credentials in the game and checking out over local edits.
It costs a local build and needs matching dependencies. Keep the previous page
on fetch or build failure and retain assets needed by tabs that are already open.

## D-121 · 2026-12-30 · Clara on the beach at Arcadia *(story and portraits chosen by Evan, implementation drafted)*

New games rename the home island on Brim Adjacent Again as the map is loaded. Changing the
frozen data would make the change harder to repeat if the map is generated again. Old saves
keep their own chart. The character name stays with the player through changes of ship.
Save version 20 gives older games a null player name so their ship labels still work.

Clara asks before the clock starts. The answer sets the existing browser-wide lesson switch.
This keeps the stop button and Settings in agreement, at the cost of sharing that preference
across games. Development test games keep their quick start. Illustrated portraits are the
exception to the rule about drawing art in code. The portrait and prompt are in
`public/contacts/clara.jpg` and `docs/CLARA.md`.

## D-122 · 2026-12-30 · Market visits and island contacts *(Evan’s rules, migration drafted)*

A sighting lets a player send a ship to port. Anchoring any player ship there unlocks
prices and trade routes. Keep settlement management for owners. Start the conversation
when the anchored flagship opens Claim so a visit to mine coal or sell a cargo goes
uninterrupted. Keep the existing outpost cost at Andesite Mountain and give Herschel
his final line only after the player confirms and the claim succeeds. Birch Landing
keeps its existing harbour terms. Both names apply to new games on the chosen planet.
The portrait prompts are in `docs/CONTACTS.md`.

Save version 21 records market visits separately from sightings. Earlier versions only
recorded each ship’s last port and current holdings. Credit those ports on import.
Players may need to revisit other markets, including destinations of old trade orders.
A route alone cannot establish that a ship arrived.

## D-123 · 2026-12-30 · The statue, the mine and the returning tree *(Evan’s choices, wording and art drafted)*

Apply the new names to fresh charts. The correction from Andesite to Lignite supersedes
D-122 for new games. Old charts still have Herschel under the earlier name. Keep the
original landmark ID and both outcomes, including the optional two coin. Choose the
picture and wording from the chart so a saved Public Bench stays a bench. This requires
keeping the older text and drawing but avoids rewriting player history.

Keep the one-time discovery separate from the claim conversation. The Docent’s greeting
and the narration accompanying the other contacts are drafts. The statue, coal runoff
and returning tree are drawn in code. Use the existing day and night cycle to show
the stump and planks after dusk. There is no new production rule or sailing penalty.
The five illustrated portrait prompts are in `docs/CONTACTS.md`.

## D-124 · 2026-12-30 · Update old island names on load *(Evan’s choice, wording drafted)*

Supersedes the saved-name rule in D-121 through D-123. On Brim Adjacent Again an old
default name can hide a contact and leave the chart showing a bench where players
expect a monument. Refresh those names when opening a game. Leave unrelated names
and other planets alone. Keep the landmark ID so a completed visit stays completed.
Logs off Birch Landing use game time and give no cargo.

## D-125 · 2026-12-30 · Titles follow the player *(draft for Evan)*

Use the player’s level for the flagship signature. Five-level ranks can extend beyond
the current twelve levels without changing XP, perks or balance. The first three are
the wanderer, peregrine and boss. The proposed order after boss is Baron, Count, Duke,
Prince, King and Emperor. Reserve God Emperor for owning every claimable island with
no rival domains left, independent of level. Home is already held and the hub cannot
be claimed. Recompute on display so no saved rank can get out of step with ownership.
Older saves with no character name show the ship name alone.

## D-126 · 2026-12-30 · Keep the chosen view *(draft for Evan)*

Let players inspect an island at deck scale from across the sea. Zoom alone used
to return the view to the helm. A detached view now stays detached at every scale
short of the whole disc. The player may need to use Ship or R to resume following.
Keep following while zooming over the flagship itself or using the zoom keys from
the helm.

## D-127 · 2026-12-30 · One flagship row at sea *(draft for Evan)*

The lower card repeated the fleet gauges and competed with the controls for nearby
shores. Keep the gauges in the fleet. Show food, money, the first drive choice and
urgent actions there too. Expand the flagship to inspect the manifest, throw cargo
overboard or read the detailed estimates. This adds one click to cargo handling and
leaves more chart visible at the helm.

## D-128 · 2026-12-30 · The view from the helm *(draft for Evan)*

Put the command bar on the Esc page. Keep pause, speed feedback and the menu within
reach while steering. The extra step to reach commands leaves more sea visible.
Keep the region, day, depth and bearing together. A spinning needle tells the player
when the sea takes an interest. Keep the bearing in figures and use colour and words
with reduced motion. Shorten the deep-water warning to a second of actual travel.
This gives less time to turn at full speed but avoids sounding the alarm while
travelling slowly beside a boundary.

## D-129 · 2026-12-30 · Food, fuel and freight *(draft for Evan)*

Count the first 18 provisions and eight compatible fuel units separately from cargo.
Derive all three holds from existing inventory so an old ship keeps every unit it had.
This frees cargo space even on older ships. Q works at any owned anchorage without
a warehouse. Use a single transfer against the local shelves to avoid buying supplies
or losing cargo. Coal takes priority over timber where the displaced wood will fit.
A full shelf can leave freight aboard and an empty shelf can leave the crew short.

## D-130 · 2026-12-30 · Moving workshop jobs *(draft for Evan, revises D-085)*

A row occupies the space the job costs. A tall hull can push later jobs below the
fold, but the cost of adding it is visible. Keep one line of information per job,
with full details on hover. Dragging a waiting job off the list returns its materials
when there is room. Keep buttons for the keyboard and a separate confirmation for
giving up work already started, since that loses the materials.

## D-131 · 2026-12-30 · Introductions and treaties *(draft for Evan)*

Reserve Peace for negotiated terms. A new game begins with all four powers Unaware.
An introduction or encounter in their waters makes a power Neutral. An attack can
start a war directly. Save version 22 treats old default peace as Neutral, since
the old format records no introduction or signature for it. Giving those games
another first meeting could erase the effect of established relations. Keep
reputations, demands, tribute, wars, truces and pacts.

## D-132 · 2026-12-30 · Clearance under lighter loads *(draft for Evan)*

With rations out of the freight calculation, a cutter hit land too hard on a familiar
route and a skiff overshot the flax field at half sail. Measure the pilot’s clearance
from the hull edge and set the waypoint for shore resources farther out in the working
area. This can lengthen a coastal route. Keep the original collision damage, time
limits and gathering radius.

## D-133 · 2026-12-30 · A familiar face ashore *(draft for Evan, revises D-122)*

Show a welcome beside the harbour scene without opening a second dialog or asking
the player to claim anything. Keep the original lines for Claim. Reuse goodwill
and stability to keep the welcome tied to events the player already understands.
No separate relationship score is saved. At a market, negative goodwill is wary
and the agreement threshold of 60 is warm. Elsewhere a settlement is wary below
55 and warm at 65 or above. Unclaimed shores without a market start neutral.
Clara is always glad to see the player.

Use the existing portrait for neutral and two sheets of original illustrations
for wary and warm. Each sheet loads four characters together, so the first visit
costs more to download but subsequent visits can reuse the same art.

## D-134 · 2026-12-30 · Market rations and island pay *(Evan's choices)*

Keep the crew's round-trip ration aboard at the source so the garrison can't eat
it. Take what the shelf can spare and sail short if need be. Only surplus food
is for sale.

Amends D-118. The island pays between orders only while its captain sails a skiff.
In a larger hull the player pays the usual wage. Island captains remain outside
the hiring limit.

## D-135 · 2026-12-31 · Start saves afresh *(Evan's choice)*

The new disc starts at save version 23. Carrying old planets forward would mean
keeping the old geography through the redraw. Tell the player to start again
and leave the save in place, since stable can still open version 22. Later
changes to the saved state need a migration.

## D-136 · 2026-12-31 · The wind and the passages on the new disc *(Evan's choices, implementation details for review)*

Let the prevailing wind wander all the way round. A fixed prevailing direction
made the same crossing take two minutes on one side and twelve on the other.
G2 allows the swing and G3c calls for three to five minutes. Widen and slow
the long wave together so the wind still changes at the same rate locally.
Measure the middle crossing over 41 departures in 23 game days.

Give the pilot the next sea as its destination. A short moving target hid
the risk of a long outward tack. Every helm allows for the current and room
to turn. On a big coast, reckon the time on both tacks and keep the chosen
side until it closes or the other saves seven tenths of the remaining time.
Choose afresh once the destination has moved a quarter turn round the island.
Measure from the bearing when the pilot chose the side, so that chasing a
moving ship doesn't mean choosing again every few ticks. Version 24 saves
that bearing. On opening a version 23 save, the pilot chooses afresh.

Give a slow ship room for a day's drift in a contrary wind. On the last
approach to a berth, let it tack nearer the fall. In either case discard
a heading if the pull six seconds ahead would beat the best tack back.
If none is safe, make as much headway inland as the coast allows.

A captain out of sight follows tangents and an arc round the ocean where
the ship's draft requires it. This keeps the chart, pay and food on the
same clock without sailing every ship tick by tick. Powers can cross the ocean.
Skiffs go straight between islands on a shelf. Of 22,276 pairs on 40 planets,
none needed a detour through the centre of its sea.

A damaged ship can take longer than the twelve days allowed a fleet. Save
its pace at departure so a change in its cargo cannot invalidate its arrival
date. After a diversion, the nearest reachable island starts the new leg.
Keep the port that loaded the cargo separately so it still gets delivered.
Keep the saved arrival when the chart changes. Accept a passage from half
to twice the new estimate at the saved pace. That leaves room for a change
of route while ruling out an instant passage or years at sea for a short trip.
On a beat to a shore site, aim four hull radii inside working range where
there is room. The shallows still have to give the ship a clear berth.

Danger follows difficulty. Deal at most one landmark to a sea and none
in the deep (G5a). Keep the Mainland in the inner ring and the other
continents on the hard rim. The smaller landmarks follow their reward
band round the rim, with the inner seas open to hard ones too. An event about
the fall needs the edge nearby as well as a hard rim sea. Teach the edge
on approach even at home. Hearsay, hiring and passenger deliveries reach
28,000 units to cover the next sea.

Of 64 names, Brim Proper scored highest among the 14 that qualified.
Keep the Reasonable Sea and the name on the chart. At a deep radius of
29,750 the shortest median was 159.1 seconds. Moving the deep seas in to
28,750 puts all 36 crossings within the agreed tolerance. See the
[survey](docs/new-disc-survey.md).

## D-137 · 2026-12-31 · Rim crossings and the Reasonable Sea *(Evan's rules, tuning for review)*

Cache one chart per draft and fitness. The open stretches form one arc
through Arcadia, even when the shorter way round is closed. Use the same
arc for captains out of sight. Charge 97% of the crossing loss by distance
made along the line between shelves, counting both directions. Charge the
remaining 3% by time at the usual 73 units a second for a skiff, scaled
by hull speed and slowdown. The anchor still reduces wear.

Keep the whole home region safe. Ease the following wind in over the
600 units outside its border, with a floor of 80% inside. Weather and
battle keep their own wind. See the [survey](docs/new-disc-survey.md).

## D-138 · 2026-12-31 · Names and weather on the larger disc *(for review)*

Give every sea room for its islands before placing the names. Fit them at
ordinary size before enlarging any. Keep their bearings through a zoom.
If the ship crosses the lettering, pin her position and draw her alongside.
Count overlapping flags by owner and sea. Name islands from 0.055, keeping
the chart key and marks to 0.16.

Keep each name beside its island. Fixing the centre on the chart left
the name farther out to sea with every turn of the wheel. Pick a side
from the islands seen, below if there's room, and keep it through the
zoom. Allow for the coast, the mark and the harbour sign. Fit the most
crowded islands first. Where a line is unavoidable, keep it short and
give priority to the view from 0.08 in. Hazards, sites and the ship
give way. On desktop, match the key to the width of the compass and
keep the type full size. The key still scrolls on short screens.

Keep weather everywhere so the view cannot affect a forecast. Aim for 265
storms and 70 cloud banks. A storm reaching home continues as cloud. Sample
the wind every 2.5 seconds, interpolate for drawing and let nearby boats
share a search. Repaint the distant sky within half a pixel of drift.
Run `node scripts/views.mjs` for coverage and timings.

Evan chose a faint mark at each storm's centre on the world view so the
islands, names and flags stay clear. From 0.055 to 0.07 the marks fade
out as the clouds, storm outlines, rain and arrows fade in.

## D-139 · 2026-12-31 · The Audible Edge lies widdershins *(Evan, 2026-12-31)*

Evan put it three seas widdershins, past Kopekiya, which leaves the third
turnwise for Greenwood (P6). The planet is frozen again from the same seed.
Six of the rim's names change place. No shore, island or wind does, so
the crossing times stand.

## D-140 · 2026-12-31 · What an island remembers *(Evan, 2026-12-31: okay for now)*

Keep the contact’s business apart from the holding. A revolt can cost you
the island. It can’t undo a favour, heal a bruise or withdraw the ruler’s
invitation. Format 25 saves the step, when it began, things in hand and
the sea’s decision. That costs a little space and keeps errands out of
the hold, where a wreck could make one impossible to finish.

Use the same handover for a favour, a purchase and the ruler’s decision.
That keeps the boat and crew to one per island where they’re due. Buying
needs no goodwill. Start at three times the sum of the dearest answers
at each step, counting goods at ordinary value, with a floor of 1,000
coin. That can overprice a short route. It keeps the errand worth doing.
On a written island the usual two points a day lost to resentment
last even after a change of hands.

## D-141 · 2026-12-31 · Starting a sea again in a test game *(Evan, 2026-12-31: okay for now)*

Start fresh in the sea the ship is in, even if she sailed there from another.
Draw new luck for the weather and boats. That gives up an exact replay, but
lets the writer try the same first landing under different conditions.

## D-142 · 2026-12-31 · Ur-Gamesh on the frozen chart *(Evan, 2026-12-31: okay for now)*

Rename the nine islands when opening the frozen planet for a new game. Give Gamesh the
largest port and Erubat the one selling ore. Qarit keeps a timber shore so no market moves.
Allow visits on the seven shores without markets, with no harbour services. Paint clay on
the cached chart layers inside the sea's own border. This keeps the generator and old saves
intact. Comparing the same start before and after changed only the name of region 14 and
the names and nicknames of islands 58 through 66.

## D-143 · 2026-12-31 · The price of a reply *(Evan, 2026-12-31: okay for now)*

Save the choice while its speaker answers. Hold time and settle the bill on **Go on**.
That costs another saved field but lets the player return mid-sentence without paying
twice. Derive the perk from the sea’s decision. It shifts both present opinion and the
point it drifts back to, so the choice still matters at a first meeting far round the rim.

## D-144 · 2026-12-31 · What the priests sell and whom they catch *(Evan, 2026-12-31: okay for now)*

Keep bitumen off the markets. A shore sale works on all nine islands at one price,
at the cost of automated trade. A burned temple opens an ordinary pit. Tar stays
on the hull without taking a fitting slot and shares the strakes’ crossing point.
Scraping starts at anchor so it costs time without another order. Gatherers use
the ordinary toll and battle rules with a fixed skiff crew so the first fight
stays within a cutter’s reach.

## D-145 · 2026-12-31 · What the reviews of Ur-Gamesh changed *(Evan, 2026-12-31: okay for now)*

After the first fire the player goes back aboard, and the contact laughs about it on the
next landing. The entry keeps those lines for later visits, and the first version said them
beside the burning temple. It costs one more press of F.

Nothing on an island can be bought, sold or dug before the priests have been seen. Hiding
only the buttons would have left the orders open to a captain's standing harvest.

Let a save hold a Gatherer that has just crossed the border, and send them all home in the
same moment as the king's answer. A strict check there cost a player the whole game to
catch a boat that would be gone a second later.

An island's boat and crew still come only with claims in the home sea. H1 promises them
everywhere, but captains can't trade outside the home sea until the trade network is built,
so eight of them would draw wages and wait. Evan accepted that for now, in the test game
(2026-12-31). H1 stands, so this is a gap to close: when the trade network is built, every
island already claimed gets its boat. That condition is Claude's; Evan was shown it and
didn't object.

## D-146 · 2026-12-31 · Going back to Ur-Gamesh *(Evan, 2027-01-01: approved)*

Count leaving the shallows as leaving Ur-Gamesh, as for Pirrig. Keep the news if the
ship crosses before supper or somebody else has the floor. Clara's answer takes three
days at most. Reaching the home shallows brings it sooner. A test begun in Ur-Gamesh
can go straight to Arcadia. If the ship leaves before evening in that test, catch up
with Bernard on the way, then read both letters. An unnamed player is “Captain”.

Format 26 saves the turn and the answer while it is being read. Settle the cost on
the last Go on, as in D-143. A purchase or a beating gets its full speech on the next
visit if the contact has one. Skip Hadda's, Temmet's and Belet's purchase speeches
when the player has already settled the problem. Ennan's still holds. Buying back
an island leaves gifts for amends in hand. Gamesh can be reclaimed either way. The king has
neither speech. A purchase can run straight into a second conversation. A short reminder
in the same words stays until
the player makes amends ashore. Leave resentment on the island as in D-140.
Version 25 kept enough to recognise an unfinished errand bought out, the barrel and
the trousers. Omit a quotation when the old save can't say which answer was given.
Give an old test saved in Ur-Gamesh the same shortcut as a new one.

Use the ordinary rules for a spare hand and a free berth. A full ship can come back
to Immer's question. The hand left with Hadda stays there for good. Declining leaves the shopping
available for another visit. A skiff worth at least one coin will do. Show the first
empty one laid up at Qarit by name and use the same check for crew and cargo as a sale.
This keeps the flagship and its people safe. Belet takes all food aboard, even in a
test game. Holding the rope and sitting with Immer move daylight on to dusk. At night
there's no daylight left to spend.

## D-147 · 2026-12-31 · Saying more in Ur-Gamesh *(Evan, 2027-01-01: approved)*

Allow 62 words in a turn so Dakku can finish the story about the trousers before
he asks for deep water. Count the opening and greeting too. If the first turn
won't fit, give those two a page of their own. Keep each marked break and
fit whole sentences in between. Temmet gets a pause before she tells you about
her nan. On a phone put the portrait above the words so they get the full width.

Let a fresh press move straight on. Holding a key down still advances only once.
Keep the pause that guards the altar. Save the island whose problem is being
read, even on an errand elsewhere. Once the player has answered, count the
original turns before the reply so a save made on that reply still opens there.
Open the second turn at Qarit in version 26 on the third, where Temmet asks
her question now. A greeting can change with a visit, so keep it out of the turn numbers. Split the written
speech before putting in the player's name. A slash in a name belongs to the name.

## D-148 · 2026-12-31 · Bigger pictures *(Evan, 2027-01-01: approved)*

Give the words and answers their own scroll beside the portrait. Use a page up to
76 rem wide, capped at 1,720 pixels, and enlarge the words by a quarter. Below
54 rem of usable width, including at double text size, put the face above the
words and give it at most 22% of the window height or 14 rem, whichever is less.
The calm picture sets the 820 pixel limit for every mood until the sheets are
redrawn. Keep the bruise and plaster in proportion to the frame.

Put the greeting first on the harbour's opening tab. Leave a glimpse of the work
below it. That keeps the drawing of the place, gives the market the whole width
and costs a scroll on arrival. Keep the small lesson card and chart card.

Follow the speaker even away from home. Temmet brings Qarit's reception and any
injury with her to Clara's. Use Clara's calm face on the beach, in letters and
on the step. Give a speaker with no picture the space for words.

## D-149 · 2026-12-31 · The player's gender *(Evan, 2027-01-01: approved)*

Leave all three buttons clear beside the name. Older saves open as Neither so the
player can go straight back to sea. Use the same starting value for test games and
bots that skip the beach. Save gender with the character. Show it above the browser
settings only while playing, with the current title and pronoun beside the name.
Save each change at once and keep all experience. Use “they” for Neither.
An unnamed character still has a title in Settings.

Keep the level cap and the terms of conquest in D-125. The six higher ranks wait
for higher levels. The crew say “Whoever's steering, they're drunk” in case it's
the player at the helm. Mr. Pellet is the false name given to the Bureau.

## D-150 · 2026-12-31 · Everything that bears *(Evan, 2027-01-01: approved)*

Z aims at sails or engine, X at the ship, C holds fire. Space follows that choice. 1 and 2 fire
early and set the aim for next time. Each ship keeps its aim and any enemy picked by name for
the fight, including through a save. Old fights start aimed at the ship. With no enemy picked,
or once that one is beaten, take the nearest in reach, then the nearest. Leaving it to a captain
lets them choose their own shot. Hold fire still holds.

Work out all shots before the first hit. Roll muskets first, then guns or chaser, and decide
whether the enemy sinks or strikes once, after both. Keep each weapon in the log. Allow for
splinters and the hands or rig left when quoting the damage. The end button repeats the early
order's figures. Keep every served arc on the map with its own name and line.

Above the map show the two sums of strength to one decimal and the last volley each side took,
even a miss. Count only ships still fighting. Use the same cutoffs as at sea. Below four fifths
of ours they're behind, from six fifths they're ahead. Read the verdict on the first turn the
player can give orders each round. Let the figures change as the shots are shown.

In a duel put the log above the orders and keep Space at the foot of the panel. Give the log
at least 5.75rem. Put the repairs and running away on one line and let the numbered orders
scroll if they need to. Keep lessons under the orders they point to. In a narrow window or
with large type, the whole panel still scrolls.

In the warning, raise the weight of a served gun without muskets from 0.24 to 0.30. With muskets
keep 0.05 up to half a crew, rising evenly to 0.10 with a full crew. A flat increase gave short
crews the full benefit too and changed how the powers reckoned island defences. The skiff keeps
the same odds. These weights are provisional.

Win rates from `pnpm fights 24`, with 24 starts each way per line, 96 each way for equal duels.
The groups below pool the five larger hulls or the five fleet arrangements where applicable.

| Ships | Before | After |
|---|---:|---:|
| Skiffs, three hands each | 45.8% | 45.8% |
| Skiffs, five hands each | 54.7% | 54.7% |
| All 15 equal larger pairs | 49.4% | 50.0% |
| Muskets and guns each | 50.2% | 51.9% |
| Guns each | 49.6% | 49.6% |
| Muskets and grapnels each | 48.4% | 48.4% |
| Two a side | 51.3% | 50.8% |
| Three a side | 52.1% | 49.6% |
| Muskets and guns against muskets and grapnels | 53.3% | 60.8% |
| Muskets and guns against guns | 46.3% | 53.8% |

The warning is still rough. In the last two rows the mean strength ratios went from 1.06 to
1.12 and from 1.13 to 1.07. In the separate trials at about 1.5 times the strength, a leviathan
with guns alone against one with both won only 43.8% of 48 fights, up from 41.7%.

**Review after firing.** Bots on `D150-review` split first moves outside the hub. In 864 fights across
all six hulls and six fleet pairings, each ship had a full crew, muskets and as many guns as fit.
Equal sides took a median 6, 7 and 8 rounds at one, two and three a side. The larger fleet won
371 of 387 decisive fights. In 576 more with varied escorts, 59 of 64 turns with only movement,
bracing or passing left came after the pirate leader fell.

In 1,888 duels we tried all 118 legal hull and arms combinations, including bare hulls, against
that same hull fitted as above, both ways. Excluding escapes and even calls, the verdict was right
on 832 of 927 opening turns and 5,797 of 6,789 round starts on our side. The leviathan check
above gave 120 wins in 256 for 80 hands against 42, both serving ten guns, only the 42 carrying
muskets. At the hub, 23 of 288 fights against rivals and 100 of 288 at the machine ran past ten
rounds. The longest took 64. Work settled 140 of 146 machine wins.

## D-151 · 2027-01-01 · What opens the water *(Evan, 2027-01-01: approved)*

O2b, O2c and P3. The number on the Ship page is for going out. On the chart
use the selected ship, including a captain's, and the shore she is coming from.
A solid crossing can still cost hull. Say so on hover, on a plotted course and
at the helm. Keep the safe rating for handling and wear. The extra step and
the way home are for finding a passage. A supply boat with an island crew
knows the way on its own run. Other crews pay even out of sight.

Remember the sea a ship left until she clears the gap. Keep that
record on taking a prize. An old save in open water gives no departure,
so use the nearer end of the gap. Keep the old free choice flag false so the
rest of a save, including paid work waiting at home, can stand as it is.

Put a refused ship 100 units inside the shelf on the line between the two
seas, facing in, stopped. She spends no fuel or supplies for the half day.
If a helm key is still down when she comes back, resume steering on the
next frame. Leave the sails down until the player raises them.
For the flagship, run the world's ticks in order. Other crews eat and trade,
the queues work and the sky moves. Leave the flagship out of encounters
until she is back. Pirrig stays aboard. Either way off the shelf keeps the
promise to Belet.

For a captain, only that ship loses the half day. Set the time she can sail
again and mark why, including in a save. An ordinary stop to trade can be
interrupted with a new course. Being put back can't.

Give both log lines together. On the way back stop
wear and the accompanying leak at one point of hull, or what she has if
less, through the tick she makes the shallows. This includes tacks back over the
departure shelf on a plotted course home. Give her time to come round on a
course back to her own shore. Leave the other dangers alone.

Show the level even when the buyer meets it. The shop and the sale ask the
same question. Use the level of the recipe wherever one exists and the sea's
distance for tar. Count harbours inside the rim as far enough out for steam
and solar. For the first voyage, build the cutter from scratch and try the
steam skiff again from an older save, so both trips still get a trial.

## D-152 · 2027-01-01 · LOOSI IS A GREAT RIDE *(Evan, 2027-01-01: approved)*

Give each sea a 35% chance of a sign at the start. Every 15 seconds of game time
an empty sea has a 14% chance of getting one on a randomly chosen island. A sign
already up has a 26% chance of coming down. Keep the first rate throughout. Nobody
can tell Loosi yet, so the later rate waits for The Bleeding Edge.

Pass up a change if the crew can see the island or the last view of the chart
could show even part of the sign. Allow for large type and a player looking
somewhere far from the ship. Draw both lots for each sea every time, even then,
so looking at one sea can't change the luck of another. Keep the signs, their
own generator and whether the crew has asked in the save. Give an older game
the same opening draw as a new game with its seed. Use “signs” to identify this
part of a damaged save.

Stand the sign above the north shore, away from the flag and the name. At 0.5
pixels per world unit and closer, use a steady pink light on a dark board,
204 by 32 pixels at ordinary text size. Enlarge it with the text as far as
the width of the screen allows. Leave it off the distant chart. Keep
the marks and ships in front. Give the whole line to a screen reader and let
the crew ask once the whole sign fits on screen at sea and there's room for
the notice without pushing another one out.

## D-153 · 2026-12-31 · The trade network *(Evan, 2027-01-01: approved)*

Arcadia’s stores hold the stock. A linked island keeps no second copy. Start at
90 of each good and add 60 for each warehouse and each finished storehouse on
the network. Joining shelves and returning old cargo can take the count over the
limit. Keep the lot and wait for room. Leave prices, collector rates, garden
shares and appetites alone. Count all the linked islands in the food forecast.
An office can still see to a cut-off island. Linked islands draw their share
even with an office open.

Ask one boat at a time in claim order, once the player is back aboard. Leave
the helm free. Show straight distances in miles to two places. Put the link
and improvements on the island’s chart page and under Your islands, with home’s
improvements there too. Give building orders at anchor on the network. Keep
each queue where it is. The bot takes the nearest link before patrols. It lands food where it is or
heads for the nearest linked island it can reach.

Check the bot’s choice of errand before it sends the linking order as well
as after. Off the network, an overdue visit can come before a claim and a
load of ore is worth fetching before digging more. Once linked, the island
needs no rounds and its ore is already at the workshop. An empty pantry
comes first. Use a missing garrison to test a trip the sloop should still
make and the skiff must refuse.

Keep a boat by its island number and the time it set off. Draw it at a mile a
day. Draw the line alone below island scale or under 36 pixels, in sea ink over
paper, so the names stay clear. Goods never wait for the picture. Keeping the
boat out of the fleet also keeps it out of a fight and off the payroll.

This ends D-145’s exception for distant claims. Leave the old island captains
and their ships in the fleet, since the player may have changed their commands,
crew or hulls. Leave local goods where they are until the first link. Retire
hauling orders, including diversions and suspended loops. Count a visible
ship’s cargo only once. Keep the old order tag for sales with a market so
selling voyages carry on through the change.

## D-154 · 2026-12-31 · Stopovers *(Evan, 2027-01-01: approved)*

Append the eleven clusters to the thawed chart, after Arcadia’s seam has
its site number. Keep the generator for bot planets and old replays as it was.
Use a separate seed for the additions. Space three or four ordinary small
islands evenly 675 units from each midpoint. That leaves room for a ship
between them. Draw the chart names from the island lists for that circle,
reserving former names too. Use the usual nicknames, themes, shore sites,
fuel and ports. Leave the open water clear. There are 40 islands, 55 sites
and 14 ports. Give the new ports their own news draws each round so they
don’t change the luck of the old ports. Keep the planet in every earlier
save as it stands.

Keep the twelve gaps for sailing. Show the same number on both halves
and give each its own warning. Spread a gap’s battering over the sum of its two stretches of
rough water. A ship going round the shallows can take a little more damage.
A stop shares its circle’s sailing rules and can send a boat home. A power
can take an island there later. Neither side can control the cluster as a sea.
Keep the sea counts, the gap survey and the thirty places for new story
rocks to the original seas. Time the legs separately in the same weather
as the first survey, using a sailing leviathan inside.

Keep the Gatherers in Ur-Gamesh. Test their turn at the border with The
Hollow Hill. The old test put both ships one unit from the middle of the
stop. Keep the zoom limits and the browser test’s time limit. Send the
repeated clicks together and check the last click separately. That test
uses a generated planet with no stops, and the menu was open with Zoom
out available when time ran out.

Joining D-158 through D-165, put the stopovers after the home coal seam and
before Lid, Tinder, Between and Slurp. Combining shores leaves gaps in the
island numbers. Adding the stops afterwards would reuse two numbers and
change which sites the seed puts on the islands. Keep the original chart
checks with the two seas written at D-154 and check the stops on the joined
chart by region. The [survey](docs/new-disc-survey.md) has the new names.
All eleven pairs of times stayed the same.

## D-155 · 2027-01-01 · Type and the sea's plate *(Evan, 2027-01-01: approved)*

Evan chose Alegreya for names and reading, Alegreya Sans for controls, labels and figures,
and the same light paper and burnt edges in every sea. Load the five faces with the game
before showing the first page. Resolve them from the game module and include the icon
paths in the interface so both work from the shared library. Leave the chart lettering alone. Use each sea's
plate behind the compass and harbour names and around a portrait. Fall back to the
Reasonable Sea's teal. Use deep plum for Low on the clear palette. It stays apart from
Good and Bad under all three colour vision checks.

Show the level and flotilla together. Leave out the empty fuel gauge under sail unless
there are other ships to line up with it. Measure food against the provisions the ship
can carry. Notch low bars at half, with existing alarms taking priority. Give urgent
notices and raiders the warning mark, starting advice and weather tips the lamp, other
news the letter. At phone width put the watch and compass in a scrolling column below
the ship. Keep the split at large type where there is room for it.

Keep just the last line for the eye, while the conversation is open and there is room.
Leave the answers in place and let their list scroll too if the answers alone are too
tall. Treat 34 pixels as the market row's minimum so the 36-pixel buttons fit. Keep
work and island actions under Ashore in the key guide, full pages under Pages and
the remaining controls under Sailing. Leave the fight's own key list together.
Use the current crew against berths aboard and against the starting crew in a fight.
Keep the log and End turn outside the scrolling orders. Give a side that overflows its
own keyboard stop. In a small window let the lists on the empire and powers pages sit
above their details.

After the browser checks, put urgent notices first in the reading order too. Fit whole
cards in the space below the toolbar and clear the count when nobody is waiting. At
double size allow the notices 36% of the height, or 48% with the count. Let the trade
boat take clicks anywhere on its card so the port picker works. Keep the crew's aside
with its own card when it scrolls. Give Clara's buttons 12rem and put her name beside
the lesson title when space is short. Leave two lines for the answer in Settings so a
second click on a different key lands where the first one would.

Leave 3.75rem over the battle map for two lines. With several ships give the sides up
to half the panel and the log at least 3.25rem. In a narrow panel scroll the sides,
balance, lesson and aim together. Give the orders half the height and keep one line of
the log. Bring the machine order and anything Clara points to into view without taking
the keyboard. At a harbour let the description give way to the Build button. A space
in the queue takes 3rem so the button and the rule fit even on a one-space slip. Allow
the portrait 92% of the room ashore, still capped at 60% of the window height. Limit
the machine on the last page to 19% of the height to leave room for Sail on.

Load the game while drawing the paper. Measure notices when their contents or room
change. While ashore, claiming or reading a new level, refresh on orders and on
leaving. The sea's clock stands still there and rebuilding the page ten times a
second costs time at the keyboard.

Keep Duke’s Skip beside Go on as a quiet answer. Use the same turn and
answer list in every sea. Let a conversation finish before showing a new
level. Eight claims and a sea give 280 experience. Start the browser tests
of the final choice at level four so that discovering the shore on arrival
doesn’t open a card before the first key.

On review, count an urgent notice's time only while its card fits. Keep the
trade question available. Give it and a claim at sea their own sheets. Count
provisions for treadmill paddles. Use the existing reasons for a refused
dive, shot or return. Wash Harm with 4% ink under the pointer and 8% when
pressed. Mix the ship's 10% Good with the sheet so a second wash can't
darken the first. Both inks stay readable over the darkest stain.

Put the keyboard on the first waiting perk on opening the record and after
a choice. With none left, use the scrolling panel. Keep the space for the
confirmation. Drop the second click if the dialog has changed since the
first. A fresh click or a key can go straight on.

Keep the island of a split greeting in the existing facts beside the shared
speech cursor until the reader advances, answers or leaves. This keeps the
first request at turn zero, even when it is the only turn. Old saves without
that fact still open on the greeting. Keep the last greeting or reply above
the next turn while it fits. Without a portrait, give the place its caption
below the conversation and keep the full width for speech.

## D-156 · 2026-12-31 · The Reasonable Sea and the big button *(Evan, 2027-01-01: approved)*

Keep each [sea](docs/SEAS.md) behind one registry export. Give the existing Ur-Gamesh
files an entry of their own so its words, rites and special visitors can stay where
they are. Keep one speech cursor. In a save on the authored disc it travels with
Ur-Gamesh’s memory in the record of seas. Create the other entries as needed.
Older holdings count from the start. A new chart takes the registered names.
A plate can repeat small paths in ink over a wash. Start at four times their size,
320 units apart, at 18% opacity. A contact without an expression sheet keeps one face.

Use **C** for problems and the plinth, **F** for visits, with **The statue** and
**Machines** under the greeting. The last turn counts as seeing the big button.
Keep it through a reload on that turn. Closing the page passes it up. Reuse the
ordinary ship loss for a fatal choice. Elsewhere a second conversation waits for
a second sea to be settled and any grudge to be made good. Ask why at settlement,
send the letter on leaving and use Clara’s existing wait for the reply. Keep
Ur-Gamesh’s own timing.

Arcadia identifies the authored home sea. Keep the usual price or outpost supplies
and hand. Force here takes a show of arms and the usual goodwill and stability costs.
Give Herschel a clean patch and the others a torn sleeve. Keep one point of hull if
a leak would sink the ship here. The rim still wins. Watch or skip to the next
morning in one scene. Carry the open crate as the mangle. Keep the test game’s
usual head start on fetches. The necklace leaves 60% speed. Throw it while under
way at least 650 units past the island’s reach. If it falls short, it is back by
morning. A tree left standing gives the first unvisited sea’s port and exports as
gossip. Its own timber stops. Industry continues.

Put the whole name on the stone and repeat it in the Docent’s greeting for reading
at any size. Add the graffiti as soon as the choice settles. Cut the winning
market’s margin to zero. Without a market send five coin every five mornings.
The others sulk for three days and add five percentage points to the margin.
Household Name adds the same five points at foreign markets. Keep all earned
sea perks on the record. The short action labels, the invitation, the unlit
scene, the gossip, the present, the greeting by name and the perk descriptions
are drafts in `src/content/seas/reasonable.ts`.

## D-158 · 2026-12-31 · Tena and the nine sons *(Evan, 2027-01-01: approved)*

Use the nine islands in chart order. Keep The Scale Model on Uulen as a landmark.
An island with a contact keeps its local name. Put cream letters on dark red
(7.61 to 1), with red horses and stitches on sky blue. Draw the track, the knees
and the finished chin on the chart. Keep the sons and the raiders outside ordinary
traffic so nobody can sink them.

Use **F** for the first landing and **C** for the problems, Sarnai, Chimeg's lesson,
singing and the sons. Race by sailing clockwise within 600 units of Dzuun's reach.
Saruul takes forty seconds. Take Tuya's passengers 120 units clear of Uulen and
anchor there again. Count carrots as provisions, two or four. Give Chimeg eight
seconds of sailing time to refill the cup. Put the felt monster aboard as soon as
Enkhe asks. A rough crossing costs up to two provisions and it settles a quarter
day after leaving rough water. Give the map on returning it. Use the existing sea
record, including the captain number, so Oyuna stays chief even if Sarnai is lost.

Start Batu at level one and 200 coin. Give the horses 70% speed and one provision
per minute at full ahead in a skiff. Use the crew's rowing pace on the treadmill.
Give Sarnai a cutter, ten hands, twelve provisions, muskets and grapnels, the
duelling habit and 40% more boarding strength. Keep her wages and ordinary risks.
One rider raids each day under way until settlement. Send the sons every four
days after the button and let them sulk for 0.08 day if refused.

Fight Ogdo in Tena using the ordinary island battle. Give him a horse skiff,
two hands and 65 hull. A defeat leaves the declaration open. A victory waits
for the player's answer. Conquest adds 20% to apparent strength in demands
elsewhere and costs one stability a day here. The mandate adds 25% to boarding
strength, costs ten points with the Bureau and brings complaints after ten days
without another claim. The action labels, descriptions, short scene directions,
ship names, perk text and notices in `src/content/seas/tena.ts`, the horse drive
and its warnings are drafts.

## D-159 · 2026-12-31 · Mai Tai Town and Free Frunkle *(Evan, 2027-01-01: approved)*

Use Nobody’s Turn for the [resort](docs/backlog/mai-tai-town.md). Put the bar and
hotel at its two ports and keep the Day Light landmark on Lost Flip-Flop. Apply
the names after placing landmarks so the story and its island stay together.
Use a peach wash (#ffe2ae), red ink (#9b4732), bunting, striped deckchairs and
scallops. Put dark teal words (#163e48) on gold (#ffda96). Press the wedges
into a clay brick on the chart at Tell Ushmu and repeat the words ashore.
Share the extra line with the settled plinth. Give later islands a list of
[sites](src/content/seas/free-frunkle.ts) to add to.

Keep one sea record, one speech cursor and the existing story inventory. Allow
a local errand beside a claim or after it, gifts outside a claim, a choice tied
to its host, an interruptible performance, weather before landing and a meeting
aboard. Let Lenny speak first on C as well as F. Send the player back to Last
Call once all eight are in. Clear spare errand items when the island changes
hands. Skip starts Duke again. Count the verses in silent turns with a key
change. Let Bernard or a named hand taste. A thank-you at Proof earns the
bottle for later. Once Frunkle is out, use Marguerite’s line about missing him.
Keep the good rum for both drinks. Let the empty bar mix the second one.

Start Lenny’s drink at five coin, Mr. Lime’s bill at 120 and the level-three
sun deck at 300. Toss a separate seeded coin for Lenny’s joke. Add twelve
365-day years to the calendar alone. Put beards, tans and cheer in the boat
log. Let home and other holdings mention the absence. Pay two coin a day
and give a warm reception from strangers on the rim for Last Orders. Pay
25 for On the House and halve thrust for half an hour after leaving port.

Each hour under way give a party an 8% chance of boarding. Tell it in the log,
take up to three hull points down to the leak threshold and stop propulsion
for half an hour. At anchor with a spare hand give one a 10% chance of going
to the pool. Keep the hand on the books and cut thrust by a fifth until fetched.
Warn at three. Start the strength-three squall at four and clear it at five.
Give a free Frunkle a 15% chance of wrecking the attacker as a fight opens.
In rim seas three or more crossings out, send Delphine in a fully crewed
diesel brig with copper, muskets and two guns, 200 units off. Give a day
between attempts. Use ordinary battle and spoils. She grants no blessing.

The short prompts and replies for Lenny, the errands, mixing, the vat and the
admiral, the question about Frunkle, action labels, scene descriptions, log
notices, perk descriptions and brick caption are drafts in the three content
files. Keep Hildy and Gert’s consecutive lines together. For the old inventory
test in ur-goods, pick a rim island without a written sea. Its previous pick
now gives an ingredient. Keep all the checks on the old save.

Joining Tena and Mai Tai Town, keep the first speech on **F** in both seas.
On **C** Lenny speaks first in Mai Tai Town. In Tena the island's request
opens straight away. Use one clock for both seas. A rider can raid before
a landing without leaving a sea record. A party boat needs a record to
keep track of the dancing. Neither visit at sea counts as going ashore.

Keep the seventeen original speakers in the greeting snapshot and add the
nine from each sea. Each new contact has one greeting across all three
moods until the expression sheets arrive.

## D-160 · 2026-12-31 · Kopekiya *(Evan, 2027-01-01: approved)*

Fit [Kopekiya](docs/backlog/kopekiya.md) to What the Tide Kept on new charts. There
were ten islands. Put the smallest one's fibre on the opposite shore of Sapog,
which already had fibre. That keeps the two ports, every site, the other island
ids and the crossings. Put Blankograd on the large island and Kotel by the coal.
Keep the crew's old names. Leave old charts alone. Give the nameplate ivory
letters on slate. On the grey form use red boxes, black bars until the first
anchoring and fixed-width type. Snow stands still with motion off. The ice
keeps its real position so the player can steer. Start with eighteen paths,
clear of shore, and five hull points a second under way in ice.

Use **F** or **C** for the first visit. Show bare feet by the ship. Count a load
the flagship fishes as one catch and put SHOES in the third net. Keep Fenya's
errand after purchase or force, even across the choice. Forging puts shoes on
even if the player still has the folder. Stamp the player on first anchoring at
Pechat. Keep one blank form at a time. Put the free resume under **I** with the
player's name, claims on record and ships lost. Read these afresh each time.
Use an ordinary berth and hand for Osip, name him in the log and keep which
Osip in the answer. Let the player make room before picking. Sell four coal
at a time for one coin and use the usual level two and 200 coin for steam.

Odarka waits until the eighth claim. Start the chosen errand then, with no
perk or handover until the last stop. Collect files in any order. Use the
existing sea record for the papers, visits, choice and errands. A shore can
offer business alongside a problem or after it. A load for sale checks hold
space and coin. A conflict can have stops of its own. The short labels,
directions, queue and match prompts, stamp, notices, wary and warm greetings,
resume headings and perk descriptions in the sea file are drafts.

Use local pirate stops for inspections until settlement. Start at twelve
coin, with the ordinary rules for a short purse and a fight. Talking works
every time. Give the three filing powers ten points more trust for Bureaucrat
or ten fewer for Firebrand, both now and in the long run. Keep the Unmoored
out of it. Bureaucrats get a short greeting from traders and miss the painter,
namesake and auction offers. Keep ordinary trade. For a Firebrand halve the
patrol chase distance and charge three quarters to sign on ordinary hands,
rounded up. Keep other seas' perks.

## D-161 · 2026-12-31 · Greenwood *(Evan, 2027-01-01: approved)*

On new charts give [Greenwood](docs/backlog/greenwood.md) the third turnwise
shelf. Keep its market at Stumpage. To fit nine islands keep the Dated Orchard
and its gathering place together on a free stretch of Slice's shore. Keep the
remaining island numbers and leave saved charts alone. Record visits, clues,
the cardigan, the couple, the blessing, hazards and rumours as facts in the
sea's record. No new save version. Use dark fir green and cream on the plate
(#193932 and #ffefd1, 11.07 to 1). Anchor off a coast to clear its photo.

Let Gary speak before any business. Ask again about the pizza to use it as a
clue. Leave all five questions optional. Hearing Bev ends the warnings.
Use the Duchess and numbers 2 to 19 for Doug's entries. Keep still and give
Slacks a belt in one answer each. Use morning for both of Ramón's answers.
Count a day of sailing in the cardigan across stops, at 88% speed. Let the
crew keep it or give it back when the day is up. Carry the letter and the
bucket as story items. A party can still follow a purchase or a beating
until the agents' argument ends.

Use the usual invitation and let the player put it off, even after a warning.
Keep a one-use offer on the last turn through a reload. After a long speech,
mark the offer seen when the player answers or leaves that turn. Opening
the speech again mustn't offer a second go.
Charge a Devout or a Bureaucrat 1,000 coin on accepting a survivor's answer.
Iconoclast takes precedence. Put both agents aboard the same defending ship
for a fight. Keep the blessing separate from the survivor's perk. Use the
usual transfer of command at Bev's yard. Price strakes at 150, diesel at
400 and each sailing ship at its hull's value. Shorten the sales pitch
after force.

Start fog at 48% sight for 30 seconds in 90. A log 520 units ahead drifts
nine units in 24 seconds, at most once in 36 seconds. Within 42 it leaves
at most 34 hull. Try a breach every 30 seconds in deep water, 18% near
(520 units), otherwise 940 away. Give five seconds' warning and show the
bed for three. Within 145 of a near breach lose 18 hull and six seconds.

Give Believer two identical rumour marks in each other difficult sea
outside the hub, 1,350 units out. Within 200 one gives a wreck with 40
stock, the other nothing. For Skeptic show the trader's margins, a weaker
pirate's bluff and boats in company at hail. Keep the same prices and odds.

The new short action labels, clues, stage directions, mood cues, shop labels,
perk descriptions, boat remarks and log notices are drafts in
`src/content/seas/greenwood.ts` and `src/content/ur-goods.ts`. Keep the
crossing test on this same shelf under its new name. For the leader-line
test put Stumpage's old, longer name back on the test chart to keep the
same squeeze on the lettering.

With Kopekiya on the same chart, keep the crossing sample on its old shelf
under that name too. Let a trader say “Busy.” to a Bureaucrat and still show
the price warning for a Skeptic. Keep the same order for inspections and
remarks about the cardigan. Both seas use the same hooks for combining
shores, greeting a visitor and preparing a conflict. Keep ice and the
breaching bed on their own sides of the collision check.

## D-162 · 2027-01-01 · The Bleeding Edge *(Evan, 2027-01-01: approved)*

Keep the eight island numbers in order from Ladle Row to Brake. Add Slurp
346 east and 200 north of the sea's centre, clear of the crossings. Call it
Loosi's Soup Bowl for short. The old nickname Hush becomes Hush Now to keep
the chart unambiguous. On opening a save with the former sea name, apply the
same chart and credit its holdings. Generated worlds keep their own islands.
Use the existing sea record and leave the save version alone. Check the new
name and difficulty separately before comparing the old replay fingerprint.

Offer dinner at Slurp, with an invitation in the log. Count each clue on
anchoring. Give Wick the pencil in the conversation. Use the existing claim
page for the Ride. Each turn uses one more unit of water than the last. Give
the player 28, plus 14 for a keel. Loosi holds for four turns, one more each
for Devout and Bureaucrat, one less for Iconoclast, at most six. On a fall
use her boast from QUOTES.md and the ordinary loss. Give Tully and Bettany
a turn apiece. For the fight send a brig with 24 hands, two guns, a chaser,
strakes and 85 rig. A miss mends three rig. Keep the blessing with the result.

Use the yard levels and ship values. Start the keel at 144, strakes at 132,
brig at 450, diesel at 180 and frigate at 950. Use the existing launch and
home berth rules. At Hush keep one sealed minute at a time, 40 coin at
level 5. Use the same sea shops for hulls, fittings and single purchases.
Let a staged conflict defer the invitation, hold intermediate answers and
give a reply only on the first press. Pass battle, loss and perk lookups to
the sea at play time to keep the registry free of startup work.

Use brave for daredevils. Edge Riders pay them 60%, shake four pursuers
in five within 4,400 of any edge and risk a spare ordinary hand on 4% of
days sailing here. With Handrail, later harbours gain goodwill a quarter
faster. Start the rail 36 inside the rim and the pull 18% stronger here.
With a rail, leave 8% of normal pull when sailing inwards so the current
cannot pin the player or a captain against the rail.
Try a crossing every 20 seconds with four seconds' warning, even odds,
three or six hull at most and one left afloat. Unkind kelp catches the
first time and on 40% of later passes within 475 of the farm. Eight
seconds at 55% speed. Double the chance of new signs from 14% to 28%
after telling Loosi. Flicker has this sea's one permanent sign.

Use pink on plum for the nameplate, cyan and pink tubes, rain and running
reflections on black. Keep the faces blank for the artist. The short action
labels, stage directions, invitation, directions to Eh?, crew reports,
sailing warnings, Ride counts, rigging notice, shop tags, perk descriptions
and the words about Loosi beyond the rail are drafts in the sea's content.

## D-163 · 2026-12-31 · The Small Hours *(Evan, 2027-01-01: approved)*

Keep the old disc in old games. On new charts use The Long Downward’s eight
islands, keep the landmark under its island’s new name and raise Tinder at
(24206, 39686) in clear water. The crossings stay put. Keep the doors, berries,
poem, blessing and visits in the sea record. The quay reads the Ur-Gamesh
decision or the biscuit. Take Herschel’s one spare after witnessing his apology.
Use it for a forced island or the first honest line. Keep Grug’s invitation on
his own sea so his frigate can never turn up in Arcadia (P2).

Use dark blue #102347 and gilt #ffda83. Anchor to open a door. At dawn open
them all. Draw the next goat half as big again. Show the whole sweep of a rock
with motion off. Each rock moves 95 units either way each day. A hit takes
eight hull, leaves at least one and gives 0.08 day to get clear. Light reaches
560 units. Tinder’s big lamp takes a gadget place, costs 300 coin at level six
and reaches 1050. Keep it out of random finds.

Pick ten berries, give three to Bertram and allow a refill below three so
eating one cannot block the errand. Go round the memories in order. Give five
coin now and on returning at least three days after the last present. Draw one
of eleven sons from the game seed. Use the three habits we have. Give Peg a
short button for the better verse. Reuse the third line’s two wrong answers
when a Devout owes a fourth. The short labels, nicknames, notices, inspection,
stick, complaint about the windows and perk descriptions are drafts in
`src/content/seas/small-hours*.ts` and `src/content/ur-goods.ts`.

Grug has a fully manned frigate. Try a monster once a day under way elsewhere
at 12%. Fighting it off or outrunning it ends the visit. Putting up with it
costs 0.08 day and one item if there is one. With Good Riddance pick a pursuer
three times in four if there is one. It takes a third more damage. Otherwise a
sore hand costs a tenth of the ship’s aim. Either wears off in a day. Under
Let Off a ship that strikes keeps a quarter of each good, rounded up.

Joining D-162 and D-163, let each sea choose whether Claim opens its first
landing speech. The quay opens on either key. The market keeps Claim free
for dinner. Name landmarks before contacts so the calendar keeps its island
names. Add Tinder with the contacts and Slurp afterwards. Share the battle
result and report the end of spoils separately so Let Off takes its share
once and Loosi’s ship stays until the player deals with the prize.
Keep the planet fingerprints by checking the new name and position before
comparing under the old name. Use The Folding Stool in the story tests
because the crew now calls Log The Stool.
Check all eighteen new contacts in the greeting snapshot. The nine in
The Small Hours use their supplied greeting for all three moods until
Evan gives them other lines.

Joining D-158, D-159, D-162 and D-163, keep one first-landing flag, one clock,
one list of optional activities and one way for a choice to act without settling.
Let the host defer a conflict until the ship is there and the drink is mixed.
Check for a first press in the same hook that changes Ogdo’s reply. Keep
Delphine’s hail on the shelf and let the monsters visit anywhere. Show a shop
level once. If Frunkle wrecks Loosi’s ship as she attacks, report the sinking
to her duel so the save keeps the result and drops the missing opponent.

Keep each shore’s order of business. At Checkout, Claim leaves the comb
for Land and an installed sun deck takes precedence over its level. In The
Small Hours the quay waits its turn behind the comb and the spare errands
wait for Claim to reopen. On Suun the lesson stays open after the cup.

## D-164 · 2027-01-01 · The Afterglow *(Evan, 2027-01-01: approved)*

The fourth shelf had eight islands. Keep the shelf, channels, island numbers and old
saves. Add Lid (The Hatch) on new charts only, a circle of radius 100 at −600, −500
from the sea's centre. Give Plongar the distant island. Number the figures in the
entry's order. Use dark ink on orange, turquoise water, smiles and arrows. Mark
the chalk on the chart too. Enlarge the crater by 15%. Fade through white once
in 1.8 seconds, with no fade under reduced motion. These settings and the draft
action labels, questions, stage cues, ruling names, warnings, shop and perk text
are in `src/content/seas/afterglow.ts`. Keep the entry's words for each greeting
and use shorter extracts for the other two moods.

Keep the sea's facts in the existing record. Supply simulation functions when a
sea runs, to avoid loading the registry in a circle. Allow extra islets, repeat
landings, greetings by outcome, work finishing during talk, effects before the
first landing, shops with goods and fittings, and a choice that stays open for
a second signature or a chase. The welcome also comes before a local claim.
Waiting advances the queues by a quarter day. Give up to 30 provisions, as many
as fit. Two remarks balance Norman. A hymn and a march cost nothing to try.

A core costs 1,800 coin and four glow. Ida takes 350 coin at level 5 under O2c.
Lead costs 5% speed. Use a radius of 345 around lit ruins and the storms already
on the chart for warm rain. After eight seconds of exposure, lose 25% speed
until anchored in harbour. A glowing ship is spotted 50% farther off at night.
Keep the lining by ship name and the second life by muster name. Reserve those
names against reuse. A returned hand keeps their work and costs three points of
welcome at foreign markets while aboard. Leave actual goodwill alone.

Treat local glow as a plentiful export while the machine runs. Stop sales and
the local dangers on switching off. Award the gardens, Well Away and the
blessing on catching Plongar. The Attendants lose five points of regard.
Use the longest clear run up to 1,600 on the shelf, trying along the rim first.
Plongar starts 215 ahead, 335 for a Devout, sails at 62 and pauses five seconds
for each throw. Chairs and anchor slow the ship by 28% for 1.5 seconds within
65. Catch him within 100. Other boats leave the chase alone. A lost chase
reopens Claim without reopening the switch.

## D-165 · 2026-12-31 · The Neighbours *(Evan, 2027-01-01: approved)*

On new charts name the fourth rim sea widdershins after the landmarks have
been placed. Pair the eight shores by row and then west to east. Add Between
at (−124, 380) from the centre in clear water. Its crew name is Four Doors.
Keep the landmark. Use cream on brown for the nameplate (11.42 to 1) and
draw the torn quarters, rocks and small scenes in ink. Bring the pair back
to the bench every third day. Show the bunting for a day every 365 days
from the brawl. Tell the next morning in the log without advancing the clock.

Ask the official on anchoring. Count distinct harbours for the crew’s remark.
Use F for the ladder and the lace, C for errands and Magda’s offer. Keep the
four answers even if asked before Evermore. Try four doors in any order,
starting over on a repeat. Two questions at the fair. Put the pantry note,
Nib’s reaction and Pock’s last line in the log. Let all four blame
“one of the others” for the wall without saying who wrote on it. Amends cost
50 coin. Keep the grudge until paid, then use the ending at ordinary warmth.

Use a brig for Magda and a sloop for patrols, both with guns and muskets
within 350 units. The offer follows the player. The fight stays in this sea.
The four visitors take no berths and argue at the start and every three
rounds. Use ordinary battle losses and spoils. Rotate the patrol daily and
check origins on the muster. A rock within 45 units costs eight hull, at
most once per 0.02 days. The lace costs 140 coin at level five. Give it
30% more rail strength wherever the player goes, with no slot needed.

Common Enemy keeps local stability at least at the starting outpost value.
Add five points to strangers’ margins and greet warily until the third
anchoring. Exempt home, holdings and markets visited before the decision.
For Good Neighbour rotate new hands through the four home islands. A mixed
watch gathers 10% faster. Cycle the five letters six days apart. Offer
“Take turns.” or “Ask Magda.” Put off a letter and the sender’s island
sulks until answered. Use Between for unsigned mail. Ask again in two days.

Keep the existing sea record and speech cursor. Add hooks for putting a sea
on the chart, anchoring and sailing, extra visits and messages, battle
challenges, loyalty, reception, prices, recruitment and equipment. Spend
a one-off button on answering or closing its last turn so reopening a long
offer cannot bring it back. The short labels, questions, replies, patrols,
sale, perk descriptions, notices and wary and warm lines in
`src/content/seas/neighbours.ts` and `neighbours-words.ts` are drafts.

On the chart shared with D-160, D-161 and D-164, add Lid and Between
before joining shores. Look up islands by ID after that, since two positions
are gone. Keep both saved speech names. Use the same hooks for repeat
landings, optional questions, greetings, anchoring and preparing a conflict. Gary,
Bev and Fenya still speak before Claim when another invitation waits.
The committee waits until there is no open conflict.

Joining D-158 through D-165, place the islands added only to new charts
before Slurp so that adding it to an older chart gives it the same number.
Use island IDs after combining shores. A single anchoring can count both
a local visit and a foreign one for Magda. Open calendar doors only in
The Small Hours. Send rounds, results and the end of spoils through one
battle hook. Keep the sellers’ own words and the order of their checks.
Share one set of tools at play time and one way to prepare a conflict.
Keep optional errands at sea separate from the local card at anchor.
For the engine and helm tests, check full nuclear thrust first, then wait
at rest for scrap-sickness before measuring speed. D-164 applies in open
water too. Otherwise the ship coasts on the speed it built up before the
crew fell ill.

## D-166 · 2027-01-01 · The Place It Breathes Out *(Evan, 2027-01-01: approved)*

Keep the name opposite Arcadia. Give its eight islands their names in ID order
and put Bated (Slippers) at (0, −1800) from the centre. The centre is land.
Put the Mouth in open water at (500, −1900). On an older frozen chart recognise
the sea by the lack of Bated, add it once and credit holdings. Keep the Inland
landmark under Three Knocks. Test that local name and use another landmark for
the live renaming check. Keep losses, visits, tow and blessing in the existing
sea record. Count losses from now on, even before a first visit. Keep the save
version and the replay fingerprint.

White on black (21 to 1). Clip the ink to this sea. Leave ships, signs and
lettering above it. Turn once in 30 seconds. Show a scratch after a pass and
light 190 round the ship, 540 with the big lamp. Hold the beam and show all
coasts with motion off. Give the three approach lines five seconds apart,
finishing any unread ones at anchor. Keep the wave, coat and first hand together.
Use the words-only page for rooms, including the ceiling after the drop.
Use F for the file and roll, C for errands and the choice. Use the log for
clues, side remarks, the goose, hiccups and blessings. Group ghosts by cause,
number chairs through twelve, give each remaining group a vote and keep the
winner. Let the early ghost answer the first death if met. Keep the hat and
sandwich in the telling. Lose the hat under way. Cycle Creak’s changes on
anchoring. Give the goose an 18 in 100 chance each way of moving the odds
of an enemy boarding by 15 points.

Fix Agnes’s plan on the first visit to Bated so a refit can beat it. Check
boarding gear first, then guns, then speed. Use netting, strakes or copper,
always with a bow chaser. Mention the first holding elsewhere. Send a full
frigate and add a brig on the harder terms. Share the challenge, loss and
conversation hooks. The unlit brig circles every 80 seconds and stays away
45 after a challenge. Three false lights cost nine hull at most once in
four seconds. Push rimward by up to 13. A hiccup lasts a second every nine.
Tow at 48 percent, 32 on the longer job. Check for a break every twelve
seconds at full sail, nine chances in a hundred. Pick up within 260 and
drop within 145. Leaving this sea returns a live tow to The Light.

Give a shove 22 seconds at strength 1.55. Count slow sail near a ship as
sneaking. Give the game away for ten seconds. Quiet ships make 80 percent
under sail and 92 under power. Cut notice to 44 percent. Sell Hob’s fitted
foghorn for 180 at level seven. Keep it out of random finds. Let it carry
3600 for 15 seconds and scatter skiffs and cutters. Keep it with the hull.

Let the water finish before the rim answers, with or without hiccups.
A lost patrol fight leaves a ghost but stays out of Agnes’s file. Clear the
challenge ships after spoils unless the player kept them. Use the same
saved facts and short turns for both endings. Keep the extra button labels,
file notes, warnings, ghost reactions and short stage directions together
in `src/content/seas/breathes-out.ts` for Evan’s edit. Keep the supplied
speeches, the book, the clues and the two lines from Things Between Seas in
`breathes-out-words.ts`.

## D-167 · 2027-01-01 · Blue Murder *(Evan, 2027-01-01: approved)*

Name the eight existing shores on new charts. Put Highwater nearest the
centre, then name the others by distance from the fort. Keep every island
ID. Use cream on blue (9.02 to 1) on the hide. Low water comes at twelve,
high at six. Show four thumbprints all day. Within 0.045 days of low water
a rock within 48 units costs eight hull. Walk from Highwater to do the
errands on Leftover and Thrice without moving the ship. Send five spinning
coracles out for 0.04 days from high water. A bump costs two hull and
spares the last point. Allow 0.02 days between hits. Stop the squalls for
a quarter day on meeting. Shrink the chalk figure 9% on each of five visits
after the shears. Keep the sheep in front.

Use a separate draw from the game seed to leave one of Wednesday, Thursday,
Saturday and Sunday free. Show each diary's free evenings. Put the first
charge on F or C and its reminder in the log. Use the short step back and
step closer for wary and warm greetings. Keep both singers' humming in
the log. Keep the three letters two days apart. Give Skathe the passage
lines once per game, even if she has to swim home. Keep the passenger,
ship paint, blessing and visits in the existing sea record.

Check the seven islands and the whole town at departure. Recognise each
holiday piece by its completed errand. Remember leading a charge. Let the
first local holding lend its boat for four days. At Last Call give Skathe
a separate C conversation after On the House. After Last Orders count
fourteen days away in every 365 from landing. Show the three days after
a defeat in the story and leave Ebba in charge for that long on the clock.

Use a fully crewed frigate with grapnels, muskets and guns, plus an armed
sloop when wary. Start at ranges 350 and 180. Start at 60 rig for 0.08
days after a charge. Count a round as 0.018 days towards the next turn of
the tide while the world clock stands still. Give the passenger 65% more
rail strength. Edda charges 180 coin at level six. Track paint by ship
name and multiply the retreat threshold for skiffs, cutters and sloops
by 1.6. Seeing Blue adds 35% to boarding hands and ignores hull drag.
Edge Rider can still shake pursuit at the rim before battle.

Use a 12% smaller minimum watch for rested hands, 40% less downward
loyalty drift, 30% better repairs and two more hull a day at sea. Use
calendar days divisible by seven. Pause production, building, voyages
from home ports and trade. Keep eating, forgive any shortfall and hold
stability steady. Keep defence available.

Let a passenger forestall a named encounter. Give sea challenges access
to the ordinary battle tools, an optional escort and a timed break.
Pass the paint through the battle entry event so the replay and chart
use the same hull colour. The event is never part of a save. Always
copy the base effects before applying perks, even on a bare ship.
Add eight greetings to the reception snapshot because it lists every
registered contact. Leave the old greetings and the replay hash alone.

On joining D-166 and D-167, use one challenge for both warlords. Pass the
guard by boat ID. Let Skathe set a shorter range for her guard and slow
both ships after the charge. Keep each sea’s saved names for the two
ships so earlier fights still open. Check the nine single greetings from
The Place It Breathes Out alongside the eight from Blue Murder.

Restore Slurp at 196 and Bated at 197 when free. If an older chart already
uses the ID, append after its highest one. Otherwise restoring Slurp after
Bated moves Loosi’s choice to 198. Use ordinary shores for patrol outposts
and the earlier unwritten sea for the inventory test. Highwater now waits
for Skathe’s choice and every rim sea has a story.

## D-168 · 2027-01-01 · Inherent Vice *(Evan, 2027-01-01: approved)*

Use the Gulf of Second Opinions for now. It already has two islands and a port.
Call the port Alibi and the other island Motive. Keep their IDs and any earlier
holdings. A player who already owned the host still has a case to settle, and
gets no second ship. Check for Arcadia as well as the seed prefix before
renaming old charts. A generated planet can have the same prefix and sea name.
Keep the existing sea record, conflict and speech cursor. Offer written deep
seas after the rim in **Begin in another sea**, with the existing test frigate.

Put the places on Claim at each island. Keep the office open before and after
the meeting. List everybody by name and position. Go to the next dawn with
the workshop clock running and leave the ship at its berth. Eight timber
builds the room. The short questions, place and action labels, stage directions,
shop and perk descriptions and notices in the Inherent Vice files are drafts.
Use dark brown on nicotine yellow, orange haze, static blinds and palm shadows.
The six boats stop moving with reduced motion. Keep the words above the art.

Put the Interchange 950 units left of centre and the canvas 950 right. Give
the current a radius of 370 and a 15-second circuit. Sail outwards through one
of six gaps. The first tear stays. Hitting the rocks costs 12 hull. The grey
boat increases the range at which others notice the ship by 60% until lost.
A false front costs 180 coin at level seven. Track it by ship name, let boats
recognise her within 180 units and count a turn of 135 degrees as turning round.

For Case Closed point out a market short of cargo aboard if possible, a seller
of fittings or the local contact's current request. Bill nine coin after three
days. For Open Question use the contact's request or description, reduce the
market margin by three points and pay three coin a day. Carry unpaid coin
forward. Use the perk for the extra hand so a fight can't cost that berth.
The visitor takes one provision and 0.02 days once on each other sea's shelf.

## D-169 · 2027-01-01 · Over My Dead Body *(Evan, 2027-01-01: approved)*

Use Thursday Water and both of its islands. Put Curfew west, Glare east
and the Join halfway between their centres, 394 east of the sea's centre.
That leaves both anchorages on their own side. Clip the two washes over
the ship and under the names. Use ink and gold for the nameplate.

Keep the sea record and the save version. A frozen chart that already
owns Glare keeps it. Record the old claim, then settle the question
without giving a second island or boat. Check the home island before
renaming a sea on an old chart. Add written deep seas after the eleven
rim choices in the test menu. Keep the existing frigate start.

Use F for the post, the kitchen and the east wall. Use C for the painting,
dinner and borrowed weather. Start the post at Curfew and offer the tin
there and at each delivery. Keep the three brush strokes in words. A chair
costs 50 coin to put right. The short descriptions, painting answers, post
and kinder readings, Clara's mail, amends, directions, dinner links, supper
details, greetings, log lines, shop and perk words in the two content files
and “In the deep” are drafts.

Use an answered errand or a claim as a record of meeting the speaker.
For the guest require his answer at Checkout, for the sons a sailing
or Tena's button. Delivering the hat counts for Saelind. Keep only the
names still on the page at confirmation. For membership remember everyone
eligible that evening. Count the nine separately in Hetsut's total and
leave out the honorary card. A change of contact leaves the holding,
boat, errands and blessings alone. Use the usual second visit rule, once
another sea has an ending. Meret records the reason for either ending.

The Callers sail a brig with eight hands, guns and muskets. Bring it
alongside at 320, with the player first and no supporting ships. Keep
the Reasonable Sea safe under P2. Borrow weather for a fifth of a day.
Triple sight and halve incoming aim at noon. A nip gives half as much
sight again at night and costs 15 percent at noon. A wrap holds exposure
below sickness and costs 20 percent of speed in rain below 20.

Warn at 180. A bat bite within 60 costs a quarter of speed and gathering
for three tenths of a day. Sand moves 140 every quarter day outside 950,
stops the ship and takes seven hull within 55. The line blinds for 0.006
day. The big lamp doubles the lit radius from 600. Fit the curse to a
ship by name at level seven for 400 coin. For seven days a pirate taking
a toll has half aim and a follower stealing provisions gets no second
helping. Keep the figures in the sea's content.

Joining D-168 and D-169, keep “The deep” for both starts. The picker
already checks that label. Keep all four island IDs and use one record
of prior ownership per sea. Both detective perks use the island page’s
choice of speaker, so a lead at Evermore can name Bodkin after the
Callers have been. Pass the shared tools to `onAnchor` and keep the words
used by both a sea and its hooks apart from the registry. Otherwise
loading the hooks first can read a greeting before it exists.

## D-170 · 2027-01-01 · Pleasure *(Evan, 2027-01-01: approved)*

Use Waters Previously Mentioned for now. It already has one island. Keep
its id, coast and old claims and draw Tender over it in cream and black,
with red and blue branches, numbered labels and two rows of bones. Leave
generated charts alone. List written deep seas after the rim in test games.
Start the jar on the quay until the deep has a pilot (G5a).

Keep the rooms, observations and answers in the sea record. Save the reply
by key so an edit to a line won't spoil a save. Keep the carpenter on the
rolls. Leaving resets the room and the wet sock and brings him back without
changing the clues. Either the paper or the seats will do at the table.
Force can take a conflict island without settling it. Let a speech change
speaker and a page tip or keep the player until the last turn. Count Mondays
seven days apart from the meeting. Send the answer about the arm three days
after signing. Count Josette's fortnight from the choice and another finished
sea from the number of settled conflicts then.

Try 180 coin and level seven for the chair, 15% more sight and 3% less
gathering. Try three rounds for a minute of drifting, one day to make
amends with a contact who knows, and one black boat per sea after leaving.
It mends eight hull points and cuts gathering by 15% for a tenth of a day.
Try seven damage on touching a row and earshot of 340 at night. Tired hands
do 85% of the work. Keep the prices, positions and sizes in content.

The new words name the deep in the menu, the rooms, things to look at,
questions to ask and thanks to give. Short notices cover the carpenter,
the wet sock, the sling, the meeting, Josette's trip, the chair, both perks,
the boat and the three dangers. Use “The pleasure is mine” as the ending
title, after the player has found the answer.

Joining D-168 to D-170, keep one test picker and one check for a frozen
chart. Tender uses the same record of prior ownership as Alibi and Glare.
It can also fall by force before the choice. Either way keep the first
boat. Keep Pleasure's names and rules with its words so its hooks can
load before the registry.

Joining D-166 through D-170, give named fights one set of options. The
Callers sail alone with eight hands. The warlords can bring a guard.
Copy each ship’s effects before applying luck and rest. Traders and hunters
use the same sight range. Apply the grey boat or false front first, then
quiet or sound. A foghorn still carries through a disguise. Look up Blue
Murder’s problems and perks at play time so either module can load first.
Keep the one picker and check for Bated and prior ownership on the same
saved chart.

## D-171 · 2027-01-01 · Fixing To *(Evan, 2027-01-01: approved)*

Use The Leaning Sea for now. Its two islands already fit. Somebody’s Orchard
becomes Ours and Warm Spoon becomes Theirs. Keep their coasts, IDs and any
holdings on old charts. A captain who already owns Ours still has to save it.
Leave generated worlds alone. The test picker adds written deep seas in chart
order after the eleven rim names. Start in a frigate.

Use the ordinary sea record for the ledger, rope, visitors, single conflict
and each use of the reward. No new save version. Record each solved problem
and subsequent landing until Purl lends the book. On older saves take the
last dated solution. There is no reliable count of separate return visits
before then. Let the sea name the shore for “why” and give shore and ship
conversations the same coast lookup. Purl asks on Theirs.

Use cream on blue (#fff2c9 on #253965). Stitch the wake and coasts, draw
the porches, flags, fireflies and warning rings and show up to 90 odd patches.
Delay the smaller Sit down button by 0.45 seconds with motion on. Read the
ten supplied rows and add the captain’s attempts. Allow two seconds a verse
and print the supplied verses. Use the Bleeding Edge fight result for Tiny’s
last jar. Clara reports the visitors by letter. News comes on the first quay
in each later sea, as does Dwight until the captain takes the drink.

Start at four dry steps. Tow turnwise for half a circle within 300 of the
porch’s reach at up to 90, allowing 0.35 radians back the other way. A ground
strike snags it too. A squeaky board costs the named ship 4% of her speed.
At speed 15 or less allow four seconds to wave the helpers off. They disable
the helm for six. Give three seconds to clear a salute within 900, with 12
damage inside 150. Space salutes and helpers by 30 seconds. Warn of the
dresser at 280 and deal 6 inside 65. Try 160 coin at level five for one mat.
It cuts leaking to a fifth until mended or one day passes.

Never in Doubt gives the holding at once. Keep the errand and its gifts open
until solved so the contact can still send the player out. After one day
pause that route and add 50 coin to the last step. I Stand Corrected keeps
both answers, applies the new answer and lets Clara reply again. Offer
corrections where the problem began, and letters and reasons where the sea
asks why or at its main island. Keep the words too when one answer number
can stand for several crew members. Keep the ending, past exchanges and
losses. See [the cost of a correction](docs/QUESTIONS.md#13-what-should-changing-a-paid-answer-in-fixing-to-cost)
and [the ledger and anthem](docs/QUESTIONS.md#42-should-fixing-to-include-all-112-ledger-rows-and-all-forty-verses-of-the-anthem).

Draft words cover directions, room and answer labels, the ledger and short
results, warnings, ship and reward descriptions, the two bits of travelling
news, the visitors after Mine and the reply remembering both answers.
They live with the supplied lines in fixing-to-words.ts.

## D-172 · 2027-01-01 · Much Obliged and Brother Fig *(Evan, 2027-01-01: approved)*

Use the unseated Sea of Adequate Tranquility on Arcadia’s chart. Keep eight
shore IDs and the port at Lists. Add High Dudgeon at (−910, 510) from the
centre. When mending an old chart, reuse a missing rock’s current chart ID
if free. A later chart may already have added a higher one. Keep the sea
record and save version. Record the castle won separately so putting off
the choice neither loses it nor pays twice. Stop the curse perk on capture.
Offer written inner and deep seas after the eleven rim starts in test games.

Use cream on plum (12.23 to 1), gold, green vines, a rabbit and a monk.
Show a crown on noble shores. Keep the castle at the other end after it runs.
Use the words-only sheet and count years in the gallery until the art comes.
Use the last three true rows in the resume table, fewer if that is all there
is. Allow three days for the post. Keep Zoya’s dates line on Nul pending Evan.

Keep the nobles’ patrols and inheritances in their sea record so they can
fall at the castle without changing the four older powers’ diplomacy. Look
for a domain below one strength every fourteen days after contact. Allow
two days after the herald and check again. Start with twelve ships. Arrears
costs three extra. Two circular chains cost twenty coin each. Try a challenge
half the time, at most every 0.12 day. Multiply by 1.5 for the mandate and
halve for the Firebrand. The smaller joust pays 25 coin half the time.
Lists sells the lance for 240 at level eight. It does 18 hull damage.
The sword adds a fifth to boarding strength. Give The Distress a brig,
grapnels, muskets and 35% more boarding strength.

Require two hits in three passes. Start at 78% for a leviathan, 37% for
a frigate. Deduct nine points for a bent lance. On the third pass deduct
five per ship left after the knights intervene. The Distress holds off two
if escorting. Sink one per attempt, two with her. Show “Senior” on crew
jobs and “Senior Captain” on the roll. Raise wages by a fifth. Knights add
two to defence and strike for 16 on round two.

Revive with one hull and at least one hand. Pay two coin per holding per
day and subtract a quarter point of stability. Give a year of 365 days,
a letter every 25 and a snail 220 chart units a day. Warn at 120 and 50
and give at least 0.06 day to get away. Give Fig one wall per sea, tried
every half day at 36%, using a separate seed. Favour snails on 55% of
draws, otherwise choose from all nine. Leave a brush one time in five.
Dry a trail after two days. Keep a seen drawing a day after departure.

Use the cause of a loss as well as the ship’s position. A story can send
the player over the edge while the ship is still on the chart. The Ride
in The Bleeding Edge passes that cause too. Show the revival notice and
keep surviving crew off the list of the lost after other defeats.

Joining D-172, give High Dudgeon 197, Back in Five 198 and Composure
199 on new charts. Apply the same decision order to missing shores on
old charts. Use a shore’s usual number when free and append otherwise.
Never move a holding. Let each sea check early ownership with `taken`.
Only Fixing To recognises a prior claim on Ours. High Dudgeon requires
a joust win. Both swords multiply boarding strength aboard the flagship.
The Distress keeps its own bonus. A revival keeps the ship and cargo,
so the Company has nothing to return. Keep the nine supplied greetings
in all three moods and the existing picker labels for deep and inner seas.

## D-173 · 2027-01-01 · Finders Keepers *(Evan, 2027-01-01: approved)*

Give the Company’s old sea, The Long Pause, its new name on the frozen disc.
Keep the seat at Provisional Kettle. Add Back in Five (The Pram) in the first
clear berth 3,500 out. If the player already owns that seat, leave the holding
there as Back in Five and put Going Concern (The Engines) in the new berth.
Keep island IDs, the generic sea record and the save version. Append written
deep and inner seas after the eleven rim choices in the test game.

Use cream on rust (8.89 to 1), ticket prices at the current purchase price
and a still chart with motion off. Move the coast, sites and moored ship
together in a circle of radius 110 every 90 seconds. Take six times as long
after the choice. Use the words-only page. Leave out the parts of the
ending and swap lines about help the player never gave.

Use E for the quay and C for requests, raids, flight and the chase. Sell the
ship straight back for 18 coin, collecting any shortfall when the player has
it. Use two separate seeded draws at Blink. Mr. Nett charges 4, Lot 12 costs
3 and the corks cost 6 provisions. An afternoon takes a quarter day. Give
the crew 72% speed until morning. Show the cloud and its shade on the chart.

Give the raiders their own turns on Claim so their accounts can end a fight
before anyone sinks. Start with ten barges, less one per holding and sinking.
Add one per 250 of cargo outside the chase. Try every 0.15 day, twice as long
for a Bureaucrat. Charge 18 per shot, 55 per hole and 25 per hand, with a
60% premium for a Firebrand. Three holes sink a barge. Spikes wear down over
365 days. Take a quarter on a loss. Charge 12 hull to outrun the escort and
28 to ram in a leviathan, 65 in a frigate. Give six seconds before a tow,
then six to cut it free. Charge 5 each time after that. Paper costs 40% speed.

Sell Maud’s chair on the first visit for 9,500, or 1,700 to recover it at
auction. Keep one per ship by ship name. Count a hired escort as the guard.
Use four bearings, 750 a leg, 9,000 fuel, 3,000 sight and 400 to read a hold.
Reserve the return trip. A hostile gunner can shoot down a low flight.

Return receipts to the home stores. Return 40% of later cargo losses, rounded
up, and two salvage per hull after three days. Narrow the harbour spread
by three points. Keep the wet necklace separate from Lisa’s heavy one.
Count a boat with no hands as empty and stock above the usual amount as
cargo left on the quay. Use the prize crew and berth rules. Lose four points
of standing per label. Give an unguarded laid-up ship away from home waters
and an owned harbour a quarter chance daily of losing cargo, then a fitting.
Keep the short controls, ledger, labels and notices in the sea’s content.

## D-174 · 2027-01-01 · The Asylum *(Evan, 2027-01-01: approved)*

Use the nine existing islands of Lower Paperwork in the order in the entry,
with Observation at the Attendants’ seat, Nearer Pudding. Keep the island
numbers. Rename only on the old planet with Arcadia and credit earlier
holdings, including Observation. Keep the sea record, save version and
replay fingerprint. Allow a sea to take its home port before the player
decides its future. Reading the handbook also discharges the Attendants
abroad. Add written inner seas after the eleven rim choices in the test game.

Use plum and white for the nameplate, stitched white padding, five crayons
and a still grain beside the words. Use the wave sound for the television,
up to 0.8, with 0.12 per prisoner at the quay. Put the fog 1,280 east and
720 north of centre, radius 540. Give the crew eight seconds before sleep.
Give the launch five seconds to reach a ship at anchor. It takes a regular
hand, leaving at least one aboard. Return them to their ship at dawn if
there is room. Put the wreck 360 beyond Phantom towards the centre,
within reach at 180. A quarter day for admission, three days for Teen’s
letter and 365 days between New Years. Count anchoring at the Pile as
meeting Teen. Keep Grisha’s issue of the blank and record its use here.
Rest clears hunger. Linnet adds half as much sight again. Quilting costs
650 from the first visit, absorbs three hits a fight and costs 6% speed.
Remember it by ship name.

Count the padded fleet separately from ordinary battles so nobody takes
damage. Start with 48, less one per island, six fewer for Devout or six
more for Iconoclast. Lose one ship per 60 sailed. Sail at least 360 even
on the second trip. Use C for the blankets and guns. Five seconds between
volleys, three ships per shot, one second to throw the blankets off.
Each layer costs 22% of the remaining speed. Three put a frigate to sleep,
four a leviathan. Keep the head count through a loss and retry at any ward.

Leaving the coast ends a visit. Open House feeds the crew, gives up to ten
provisions and mends eight points each of hull and rig. Shelter applies at
war even if trade is shut. Count one more provision per holding per day.
Visiting Hours uses C to hold or release a captain, identified by ship.
Each prisoner takes one provision a day, costs two points with every power
and cuts their flag’s aim by 15% while held. Use the boat kind for an
unflagged ship. Carry the news to each harbour at anchor. Charge 3% more
there per known prisoner until release.

Share hooks for shelter, hits, hostile aim and defeated boats. Give first
landings and anchoring the usual tools, including title and defeat. Let a
foreign landing start a memory. Always copy bare hull effects before a sea
changes them. The short choices, directions, prices, descriptions, signs,
shoe bill, card, chair, news and log notices in the two content files and
the test label “Inner sea” are drafts. Keep the supplied speeches whole
in content and use the usual sentence breaks on the page.

## D-175 · 2027-01-01 · The United *(Evan, 2027-01-01: approved)*

Use The Damp Quarter on new charts. Keep all ten shores, ports and IDs.
Clerk's Elbow becomes Datum. Leave older charts as drawn. Add written deep
and inner seas after the eleven rim choices in the test game. Use cream on
red (9.34 to 1), twelve rays and a paper coast at 148% of the real one.
Keep the coast and ladder in sight so the player can land. Show a folded
corner after each claim. No moving paper. Use the words-only page.

On the first anchor offer Go on or Skip applause. Put the television,
lodgers, kitchen wall, Drab's desk and Nadia's questions under At the hatch
on F. Even a closed market leaves the hatch open. Use C for the problems.
Give Vera one mild review, praise and abuse. Come back a day later for
another try. Whisper past rows G and K, waiting when Flatt turns. Keep the
form and the jar with their sellers' seas until spent. Sell the record at
open markets for 30 coin and give it through the hatch for nothing. Keep
the list of lodgers even through a lost claim. Count early purchases and
conquests of Vacancies automatically when the eighth lodger arrives.

Start the Bureau with eleven ships and take one away per island held. Offer
Show the flag or Not yet. Lead the two left across different banks. Pencil in
eleven feet at (400, 400) and (1200, −800) and six at (−1200, 800) from the
sea centre. Officially forty. The frigate draws seven, the leviathan ten.
Warn at 490, run aground at 155, wear eight points and back off. The guns
take 17 or five every four seconds. Spare the ship the last shot. Leaving
the sea or losing a claim also ends the attempt. Grounded ships stay.
Five ships parade daily, 115 apart. Allow 67 to cut through. Take three
quarters of a day to turn and chase at 40 units a second.

Take Datum at Go to the office and end the Bureau's holdings and wars then.
Remember leaving at the girl's question so the chair doesn't break twice.
Plain Soundings adds 5% to prices. Show one wreck per sea and use 40, 120
and 600 feet for the three depth bands outside the banks. Never Better uses
the outpost starting stability as a floor, even on a new conquest. Show
official reports away from shore or farther than 140 from a captain's ship.
Keep the real stores, crew and damage. A captain leaving gets the empty
ship report. Keep the fire line for when remote fires exist.

The rim's seller table ends at level seven. Try level nine and 8,000 coin
for Nadia. Keep the submarine with the ship's name. Give it 90 seconds of
air and two speeds, 90 and 180. Warn when the trip back at half speed would
take the air left. Remember each 330-unit square surveyed. Find a wreck
within sight and take one salvage within 140, delivered on return within
140 of the ship if there's room. Name the nearest other boat in range (380)
on the fire button. Hit a frigate or leviathan for 65 and smaller boats for
110. A hostile boat within 140 takes eight hull every four seconds from
the unattended ship. A hit on the surfaced submarine sinks it.

All of this fits the existing sea facts and speech cursor. Share the hooks
for leaving a finished speech, taking the home port before the answer,
defeating a power, loyalty everywhere, a purchase fitted by its seller,
a sale at every market and a visit while a market is shut. Keep the helm,
air and torpedo in the same save as the ship. Keep the ordinary attack
penalty for a torpedo, even on first contact.

Joining D-174 and D-175, use one occupied check with each sea's own
record. Observation can be on an older chart before the other wards fall.
Datum needs the office and an open or settled conflict. Share the defeat
order. The Bureau clears its demands and returns to neutral. The Attendants
keep their terms. Neither power falls twice.

Keep the 89 earlier greeting rows and add nine for The Asylum and ten for
The United. As in D-159, each new speaker has one supplied greeting for all
three moods. Leave both Vacancies and Datum out of the eight claims that
set up the election in the browser test.

Joining the rim, deep and inner seas, keep “The deep” from D-169 and
“Inner sea” for the last two starts. Keep each home port's own record
when crediting old claims. A plotted stop at the Pile counts for Teen.
Tell each sea once when a ship goes down. Only start a sea's record if
it has something to remember. Enemy fire during a dive counts as a lost
fight at the lighthouse.

## D-176 · 2027-01-01 · Not Amused *(Evan, 2027-01-01: approved)*

Keep The Expected Hill's shelf, crossings, port, sites and three island numbers.
Give the port to Crape. Add Composure (The Good Carpet) 1,000 east of centre
to clear the other islands. Credit earlier holdings through the chart hook.
All progress fits the sea record. Keep the save version and replay hash.
Offer written stops after the eleven rim seas. A finished stopover cannot
unlock a second conversation that calls for another sea.

Use the existing sheet with cream #fff3d6 and ink #171414 (16.61 to 1).
Use a serif fallback for copperplate and seal unseen islands in red wax.
Crape cuts sight to 35% inside 410. Two hearses circle at radius 240 every
48 seconds. Within 64 the ship stops for them. The last buoy marks the shelf
in the player's direction. Pip's hour advances the queues. Leave the sheep
by answering at a holding or home. Its contact remembers her there.

Let F at Crape reach the shop before the service. A wrong funeral answer
ends the visit after the reply. Ask about the King on F even after a purchase
or assault. Each amends costs 25 coin. Pick between the medals and the King
looking away. Show the photograph at tea only if found. Keep each right part
of the voice through a retry. Spend the spare on leaving its page and open
an unused vault at the public burial. Pip speaks for himself at the school.
Clara brings word of the visitors in her reply. Mr. Switch reads the player's
answer at Coalhole. The draft labels, wrong answers, scene and log lines,
visits, letter replies, shop and perk wording are in the two Not Amused
content files. Keep both the short retry cue in the log and the full reply.

Black sails cost 250 coin at level one. Hoist them on fitting. Let Claim
raise or lower them anywhere. Keep them by ship name like the lead lining,
reserving the name. They give 70% speed. A shot from the flagship lowers
them. Patrols and toll-takers in battle or within ordinary sight remember
until the day changes. Comic Relief quadruples positive loyalty drift and
cuts demand odds and strength for intimidating a power to 70%. Discreet
gives one current price from the nearest market per island. Pass the usual
sea tools to checks on errands and to arrivals for coast, shelf and prices.

## D-177 · 2027-01-01 · Up to the Hilt *(Evan, 2027-01-01: approved)*

Give The Buried Hand and its four shores their local names wherever the
cluster exists. That keeps old holdings, sailing distances and island numbers.
Offer written stopovers after the rim in the test picker. Use ink blue
#18384c under cream #fff6de, with flat grey-blue shores, ruled rain and
vermilion seals. Draw the shop, castles, grove, sentries and boats on the chart.

Let a conflict island have an ordinary problem as well. That leaves the shop
open to purchase or force without deciding the war or awarding the island
twice. Keep three distinct confidences in the ordinary sea record. Let Jiro
speak on Tome’s second visit and leave stopovers out of the count for other
people’s second visits. Hear Nib at Prompt after the ninth and see the visitors
at Arcadia after answering Clara. Use one metal for the shot, five coin for a
pot and fifty coin for each reconciliation. Put the three right answers
second, third and first. Run the work queues through the nine hours.

Start real swords at the fifth crossing’s level of six and 45 coin each.
Sell thirty after the doors or three after the battle over the whole voyage.
Each adds five per cent of the flagship’s hands to its boarding strength.
Use ordinary encounters for the perks so that story fights still run.
Open Hand gives an incoming enemy a forty per cent chance to talk and
removes the bluff from a demand. Within twenty per cent of even strength,
Hand on the Hilt gives a thirty-five per cent chance of withdrawal. Otherwise
the flagship misses the first round’s shot.

Block the central 500 units and reset beyond 900. Lower sail for three
seconds or bow. A squall every 35 seconds cuts speed to 45 per cent.
Keep the extra words for actions, trade, perks, letters and reports in the
sea’s content for Evan’s edit.

Joining D-171, D-176 and D-177, list the written deep seas in chart order
after the rim, then the written stopovers. Both groups had the same first
place after the rim. Keep the stops together at the end. A conflict can
open on a shore already held if the player had it on the old chart or
could claim it through its own problem. Never award that shore twice.

Use the same sea count for Dwight, news and both once-per-sea rewards
(G3d). Otherwise a stopover gives another use, and declaring Redeemable
solved can stop its trade for good. The shop has no separate errand to
finish. Keep Harlan’s and Purl’s single greetings in all three moods.

Joining D-173, put written inner seas between the deep and the stops.
Keep “the deep” for Fixing To, the label already in play. “Deep sea”
had no written sea to label on the Company branch. Keep “Inner sea”
for Finders Keepers. Before D-172 joined, Back in Five was 197 and Composure
was 198. A chart that already has Composure at 197 keeps it. Append the
Company’s new shore after it. Keep the nine supplied Company greetings
in all three moods.

## D-178 · 2027-01-01 · The way into the deep *(Evan, 2027-01-01: approved)*

Take the seven gifts from the sea records. Keep the order they arrive
in, since two deals can be made with the clock stopped. For old ties
use the order in the entry. The fourth names the pilot for the fleet.
Remember the quay too. Skathe can give her blessing in Mai Tai Town.
For an old gift or one given at sea use the giver's seat. Show the
quay once the player owns a frigate or leviathan, even one laid up or
with a captain. Leave the ship where it is.

Put the line one island sight range inside the outer edge of the ocean.
The nearest sea can change before a ship leaves the rim. Count only
inward crossings. A lost ship spends a day away, with the world still
running and nothing taken from the hold. Put her off the last rim shore
she weighed anchor at, or the nearest one if we have no departure.
Captains keep to the rim until the fourth gift. Keep the track a captain
started on even if the pilot joins halfway round. Put old rim orders
on the same route and keep their dates.

In an old game count the ship's position, a berth, market, claim, ship
or holding beyond the rim, a sea record there, a hazard met, a machine
running or a descent at the hub. Maps and gossip can mark an island as
seen. A trip out and back that left no trace can't be told from a game
that stayed on the rim. Keep the way open on evidence alone. Move a
saved reply along with the new line at the pier or the jar.

Deep starts and bots that need the crossing get the first four gifts
in the table and Hod, with the farewells over. Leave every island and
choice open. Use the ship's notices for the first gift and word from
the previous giver. At the quay use the local successor with a note.
Call Grug's stand-in the keeper of Flue. The short stage directions,
speaker labels, Skip, word from one warlord to the next and the stop
at the Join are for Evan's ear. Mr. Cope keeps his hat down.

Joining the charts with D-178, keep all eight starts under “The deep”,
then the four inner seas and the two written stops. The pilot speaks
before the first porch welcome in Fixing To, whichever side comes first.
Keep the same line under the cursor when an older voyage gains a pilot.

On new charts Bated keeps 197. High Dudgeon, Back in Five and Composure
follow at 198, 199 and 200. Give a missing shore its usual number if free,
otherwise append it. An existing island and its holding always stay put.

Use one occupation check for a host held before the answer. Count a ship
loss once, after checking for a revival. Count an ordinary sinking as a
wreck. Only a fall or the Ride counts as going over the edge. Tell the
Company separately about goods lost from a surviving ship. Show both
hull paint and black sails when the ship has both. At Ours the quilt
shares the market with the recording sold across the disc. Every landmark
now shares its shore with a contact. Check live landmark renaming on the
original D-154 chart. Apply local effects before landing so Crape’s fog
reaches a first arrival.

Back in Five sits beyond the usual spread of islands. Leave room for
shores that far out when placing the sea names, even before sighting
them, so the names stay clear without moving as the player explores.

## D-181 · 2027-01-01 · Landings and the warlords’ terms *(Evan, 2027-01-01: approved)*

Count a flagship dropping anchor on a plotted course exactly as at the helm.
Let a standing order keep its own choice of work. A captain landing alone
learns nothing for the player.

Count Bureaucrat, Devout, Handrail and a hunt still on. Loosi adds a turn
for each reason up to her usual limit, less one for an Iconoclast. The
others ask once. Use Greenwood’s existing fee. Plongar likes a rail, so it
doesn’t count against the player there. Keep the exceptions for an
Iconoclast in each sea. Keep Plongar’s choice and retries on his shelf
so there is water for the chase.

When Magda wants it in writing, repeat her offer with **Sign for the job**.
Leave the fight open. Give her brig iron strakes for the harder fight.
Keep the signature and the inspections in the seas’ existing facts.
In an older save, close an unfinished offer that no longer applies and
let the player choose again. Don’t spend coin or decide on their behalf.

Use the first true confession in the list on the quay and offer all true
ones at Coalhole, in that order. Spend Let Off on the first inspection
that would cost coin in each sea. Keep the inspector’s “Good day.”
Neither goes free already. A pirate’s demand is no fine.

Enter Osip as an ordinary new hand from Kopirka before the specialists.
Give a hand lost on the Ride the same one return as a battle casualty.
Keep the wreck rules. Add Frunkle’s second line to the opening wherever
the first is already written, keeping each shore’s own words.

## D-183 · 2027-01-01 · Seven seas after review *(Evan, 2027-01-01: approved)*

Check the other islands again when the player starts the tow, calls the
meeting or sets out to collect the patients. Keep an unfinished invitation
on record so it works again after a revolt is put down. Close an old offer
on loading if its island has gone. Keep Lucky’s office open.

Amend D-174. Return the hand to the same ship at dawn, or to the flagship
if that ship is gone. If the berth has been filled, keep both names and
allow one extra hand until someone leaves. Keep the usual hiring limit.
Open House shelters the anchored ship on a dive and a surfaced crew
at the same harbour. Away from that coast the submarine is exposed.

Give a building at most its full construction time left on Day Off, even
if work began partway through the last update.

Keep the sons’ claim history and end their outing and visits when the
list goes out. Give Ottoline’s ghost the chair label “They *checked*.”
Use both of Lucky’s clippings for the opposite sea, each with its own
ending. Remember whether the carpenter was at the table when it stopped.
Keep the original soup scene in saves already partway through it.

## D-179 · 2027-01-01 · Breaking in *(Evan, 2027-01-01: approved)*

Count the deep seas with a story on this planet. A settlement on the first
tick counts. Check at the line so a prize or a ship built early can wait.
Give each inner stop's approaches to the nearer power. Keep the flags at
the original seats even if a power moves. Use the named seas first, then
the seats, with the nobles on the spare side. Give the lines different
colours and pennants, a ship every 165 units, 34 across or 13 pixels on
the chart. Give each one brig to fight at 180, with guns and either
strakes, a second battery, muskets or a chaser. Use the ordinary spoils.

Stop 160 short and make for a point 160 inside. Keep the heading for the
player. Four seconds together at full ahead get her through. Slowing
starts the run again. Fire costs three hull a second even while stopped.
A defeat puts her back holed with at least 25 hull and one hand.
Fleeing or changing to the brig gives up the attempt. Captains turned
back get the usual delay. Remember a breach at the local quays
without changing who holds the seat. Keep old visits separate from
breaches. Use the same evidence of a visit as D-178, one sea at a time.
Extend the unreleased save format 34. Give inner starts the pilot and
count the launch as over.

Record sales when the money changes hands. Old ships say nothing about
who sold them. Temmet gets first look under the bigger ship if both
can come. Batu gets a stage direction alone. The first seller present
in order of purchase speaks once for anyone missing. Keep the words
as supplied. With nobody coming, show the naming alone. Use a ship's
usual new name for a prize, and show the scene at home without moving
the player. The yard, the stage directions, the reminders on chart and
helm and “They remember you breaking their blockade.” are for Evan's ear.

## D-182 · 2027-01-01 · Claims before colonies *(Evan, 2027-01-01: approved)*

Writing a sea or stopover protects every claim there (H1). Drop the separate
flag. Turn back any raid already on its way, including a rival’s fleet in an
old save. Leave raids alone in unwritten waters. They come back to written
seas with colonies, which rivals can attack. The Callers still come for the
person whose name they were given (H1a). Neglect can still cost a claim.

Keep the lance and the unused quilt by ship name. Old purchases without a
name go on the ship in command when the save opens. Both go down with her.
Keep The Distress out of the call list while she is laid up or still sailing.
Count the snail’s year before sending travel news. Bring the gyrocopter
back aboard when a battle starts.

Labelling Going Concern gives the port and any missing mitten before the
Receiver gets an answer. Leave the errand open. Keep the invitation after
a loss, using the last two sentences until the player holds eight again.
At Blink reverse the weather answers once the rain starts. For Honoria use
the anniversary account after the public laugh. Send Mrs. Oribe’s note
once the player has all three confidences and holds all three islands.

A link made while a declared problem is back keeps the goods on the island
until the problem is settled. Let Clara answer a correction even if her
guest has already been. Keep the visit on record.

## D-180 · 2027-01-01 · Things between seas *(Evan, 2027-01-01: approved)*

Keep one-use gifts in the giving sea’s existing record. Check there when
showing the choices and spend the gift on the last Go on. A missing entry
allows another. Keep a spent mark for Herschel. At Proof, thank Marguerite
again for a replacement. Offer the bottle at any stage of Norman’s nerves.
At Late it brings the mourners in and Quill still gets his say.

Bev charges 40 coin at level five. The box weighs two, like timber. Keep
one at a time until delivered and replace a lost one at the sawmill.
Only Bev sells it. Ordinary cargo rules let it move with the hold, go
ashore, get stolen or sink. Add zero to older inventories in save format
34. Keep accepting the earlier pocket box at Curfew.

Hang Peat’s sign at anchor when the night round could take a hand.
It stays up and the round passes once a night. Use the horn’s existing
fifteen seconds for both openings. The crew speaks once per blast at the
Interchange. Move the parade apart by its usual clearance on either side.

New labels and log notes are “Buy a long box”, “Gave Ottoline the box.”,
“Open Marguerite’s bottle”, “Opened Marguerite’s bottle.” and “Hang the
ENGAGED sign”. Use Ada’s existing log note for Ambrose too.

## D-184 · 2027-01-01 · What follows you round the rim *(Evan, 2027-01-01: approved)*

Use the titles, the hunt and the order of blessings already kept for D-178
and D-181. Read them when the player arrives. For a Skeptic use the four
supplied descriptions on the card and in the opening, as at Soak. Leave
the names, speech and replacement contacts alone. Nobody needs a new
memory and the save stays at 34.

Normally Plongar takes the longest clear run on his shelf. For an Edge
Rider take the run ending nearest the hub among those long enough for his
head start. This keeps him off the edge without changing his lead or
taking away a retry.

Use the release at Proof for the second line on every sign. Keep the
prescription's word order and show the ballot and the porch at their
usual turns. Keep both lines together in a log or a saved turn. On the
chart put the reply one line below, using the existing label or ticket
height and 22 pixels on Brother Fig's page to clear the capital. Give
Flicker's reply sixteen new colours, one for each letter. Raise the
auction ticket one row to leave room for its price.

## D-185 · 2027-01-01 · News from the deep and the inner seas *(Evan, 2027-01-01: approved)*

Count three days from the first tick in the deep with a pilot. Keep that date
with the passage so that waiting for the jar gives nobody on Tender a memory.
Extend the unreleased save 34 migration. Start the clock on opening a former
save already there with four blessings. Leave the jar in the onions as long
as you like. Open it at sea in the deep or sail to the quay.

Use the order in Dame Agony's table for the cork. Her patient comes up on
the second visit if The Asylum ended after Pleasure. Retire Teen's three
questions about her old home when the player goes inside Welcome. Keep
the two about the engine. Leave the news of Pirrig at Observation.

Put the fourth pilot on the pier. At Highwater let Skathe inspect a bought
sword once and Ebba repeat the answer to Jiro once. Offer ticket 1,906 at
Forty Kings after either ending, even without the résumé. Keep both visits
to Arcadia in Clara's replies. Her beach scene stays as it was.

Use the entries' accounts of the knights, the raiders and the quay. The
knights arrive at the first volley, the first grounding and the first move
against the escort. They change no odds. Send the letter or form with the
news of the snail. Give the snail priority while its warning stands. Count
one visit from the Callers per sea, sparing home and the stopovers.

Give Moll a separate **Take the note** so the hat and necklace keep their
places. **Tell her and hand her the note** leaves the mitten with the player.
**Hand her the note** works later at Going Concern if the player told her.
Silence still stands. Flying and diving leave the same hold unguarded.
Keep flight and storm shelter on the ship's side of the way into the deep.
Use the Mouth for the submarine's depth limit. Jory's boots stay in reach.

Use the guests' own choices at supper for the fang or bandage by each
greeting while the portraits wait. Reg's first claim changes both offices.
The casserole stays at the desk. A wrap prevents exposure at its source.
Bodkin speaks for the dwarves at Evermore. Chop still speaks for the elves.
Keep both errands, the torn page and the choice of what to say about the hat.
Leave out Saelind's replies and letters. Use **Tell Bodkin about the ladder**.
Keep I Stand Corrected from bringing back an absent speaker.

## D-178 and D-179 · 2027-01-01 · The crossings after review *(Evan, 2027-01-01: approved)*

Keep the shore every hull weighed anchor at. Count a tow and a lift from
the Visitor as crossings. For Skathe's blessing by post use Last Call,
the harbour she goes to in Mai Tai Town. Keep the actual quay when the
player takes her there.

Captains bound for an inner harbour come round in the deep and go in
on its bearing. Keep that route if another side opens. This can take
longer than cutting across the inner circle. Use the same course in
sight, looking one sight range ahead. Refuse an order for a closed side
with the blockade warning. Give the blessing count if the pilot is missing.

In old saves use the boat in sight, the captain's plotted position or
the distance along the old route. Keep the port of departure. Count a
landmark told and a record made on entering a sea. Buying laughter or
meeting Teen at The Pile alone proves nothing about a crossing. Use
the same evidence for the interim save that lacks the inner seas.

Keep format 34. A diesel sale brings Bev or Dunmore to the launch.
Remember when neither has sold a bigger hull yet so the first one can
still bring Temmet or Batu to the yard. Earlier sales on record from
those two yards were all hulls. Leave out the line about his hand when
only Temmet is missing.

## D-180 and D-185 · 2027-01-01 · Gifts and unfinished business after review *(Evan, 2027-01-01: approved)*

For I Stand Corrected, offer a gift answer only while the player has the
gift. Spend it on the last Go on. Changing back to a hearing clears the stamp
and leaves the form spent. Where several turns offer the same gift, show
it once and use the words the player chose to tell the two answers apart.

Reg can finish box nine at Scuttle from his new office. At Late keep
“He was punctual.” and let the one with the casserole finish the funeral.
At Uulen use “Nine quiet tombs.” after the sons go. Use **Go on** for
both. Keep the extra cost when the problem has come back. Trade starts
again on settlement.

## D-186 · 2027-01-01 · Who said it and what came of it *(draft for Evan)*

Keep the words as strings. A newline starts a line and `spoken` puts a tab
between a name and the words. Set the name in bold soft ink and read it
first. Leave unnamed voices unnamed. Keep the dots on signs, accounts and
old pages. Count the old separator when fitting a speech to a turn, so
that an old bookmark still has somewhere to go.

Without a picture put the place, sea and crew’s name above the speaker.
Let the button follow the words. An outcome picture takes the portrait’s
place on the same plate. Use one picture for all three fires. Its description
is “The temple burns behind the crew on the steps.” Keep the priest’s line
about the doors at Gamesh and give the crew the next line.

Use the existing reply and its saved choice. Where there was only a log
line or a perk, show those words and spend the choice on **Go on**.
Work out changing answers from the current game, including the route of
a chase and a copy of the dice for a joust. Only the answer that goes
through changes the game. Keep the log in **What has happened** for
the session. Leave a different notice, such as a new invitation, intact.
There is no new save field.

[The picture list](docs/PORTRAITS.md#what-comes-of-each-decision) counts
each button once at an encounter, including intermediate decisions and
letters. Count a lasting change to a life, an island or the sea as big.
[Some answers have no line of their own](docs/QUESTIONS.md#56-which-silent-decisions-need-a-line).

## D-187 · 2027-01-01 · Gary and the people of Greenwood *(draft for Evan)*

Give the nine islands eleven neutral pictures. The agents share one until
one goes first. Use the survivor’s own picture after that and keep both
after a fight. The survivor and the Skeptic’s labels carry their lines on
the contact, so they need no separate greeting or expression sheet. Keep
the same faces on the road when Clement and Wendell answer away from home.

Set warm lamps against wet firs. Gary has the light in his eyes. Mulch
wears round glasses and a bow tie, Skelly a dark suit and one raised brow.
The neon pine picks out the motel without lettering. Blur only Doug so
the guinea pigs show what is wrong. Give Bev the kettle, Ramón the keys,
Maureen knitted tree trunks, Clement a sealed letter and Wendell the pizza.
Match Slacks to Dakku’s trousers down to the knee patch. Keep the two
priests in matching caps so neither can be mistaken for the king.

Use short descriptions of the pictures for screen readers. Keep the
[prompts](docs/CONTACTS.md#greenwood) with the earlier ones. The
[temple fire](public/contacts/temple-fire.jpg) is ready for the Ur-Gamesh page.

## D-188 · 2027-01-01 · Pictures for the other nineteen seas and stopovers *(draft for Evan)*

Evan approved the Greenwood style and asked for the rest. Paint the other
nineteen seas and stopovers in it, each in its own light: wet neon at The
Bleeding Edge, lavender fog at The Asylum. Draw only the neutral face, and
leave the wary and warm ones until the neutral ones have been played.

Draw a second picture where the story changes somebody. Kopekiya is bruised
after force, Finders Keepers hold what you swapped and The Afterglow loses
its eyebrows after Norman. Rejected one picture with an overlay, since a
bandage over a different pose hides the joke.

Let a conversation name the face it wants, so Pip, Jiro, Ebba and the
openings named after a place have one too. Keep `face` for who speaks apart
from `picture` for what came of a choice.

Ship them as 820 × 820 JPEGs of about 300 KB, loaded one at a time when a page
opens. All 275 pictures in the game come to 86 MB in the repository. Keep the
prompts beside each other in [docs/portraits](docs/portraits).

## D-189 · 2027-01-01 · A picture of what comes of each big decision *(draft for Evan)*

Evan asked for all 113 big decisions. Paint 87 new pictures for them and keep
the temple fire for the three that burn a temple. Show the scene after the
choice with the same people as in the portraits. Buttons that end the same way
share a picture: nine inscriptions on the plinth would otherwise differ only in
lettering, which these pictures leave out. Where the story has already changed
somebody, as with the eyebrows in The Afterglow, paint both.

Show the picture on the page that tells the result (D-186), or on the next
speaker’s page where the story goes straight there. Where neither exists, show
the picture by itself with **Go on** and add no words. The button asks for that
page, since giving it to every wordless button showed some pictures twice. Keep the first
of Plongar’s two signatures quiet, since the player can still turn back there.

[The Neighbours](docs/backlog/neighbours.md) says the brawl is described and
never shown. Evan’s later list asks for it. Paint only its first punch, before
it lands.

The pictures come to 25 MB. The prompts are in [docs/outcomes](docs/outcomes), and each
sea’s commit gives its Codex tokens.

## D-190 · 2027-01-01 · Empty shores, numbered answers and four changes in a fight *(draft for Evan)*

Evan agreed to [questions 2 and 21–25](docs/QUESTIONS.md) on 2027-01-01.

- On the empty shores that offered only an outpost, offer a show of arms as well.
  Require arms, charge the usual 40 goodwill at each local port and use the usual
  stability for force. Send no militia and leave no hands behind. Keep contacts,
  ports, garrisons and local rules, including the peace of the Reasonable Sea.
- Number the answers in reading order, including **Not now**. The tenth at the
  plinth gets **0**. Accept the top row and keypad, respecting moved keys and
  disabled answers. Leave **Go on** on Enter and the separate purchase and force
  buttons out of the count. Ignore held keys and presses in typing fields.
- At the machine count each remaining action as one job. Show the work left and
  when the next push comes. Read that line once a round like the old verdict.
- For the two warnings only, at half crew or less a served gun with muskets
  counts as much as one without them (0.30 instead of 0.05). Taper to the old
  0.10 at full crew. Changing the rating everywhere would also change who fights
  and who runs. Keep damage, opponents, rewards and the computer’s decisions.
  On planet `D-190`, run `duel` with seeds `D-190-0` through `D-190-255`, the
  opponent first on even seeds. Two leviathans had five gun fittings each,
  80 hands against 42 with muskets. Before, 72 against 47.6 gave “Weaker than
  you” and “You're ahead”. After, 72 against 72.9 gave “About your size” and
  “Even”. The first ship won 118 and lost 138 both times (3.15 and 3.69 seconds).
- Once the first pirate sinks or strikes, offer **Stop pursuit** on **0**, the key
  the machine uses in its own fight. Allow it even after spending the action. Let the others flee
  and use the usual victory and prize rules. Carry on as before to chase.
- Compare next turn’s moves with and without the sail repair, using the same
  wind, hands and damage elsewhere. Say when rounding leaves no extra move.
  Leave hull and engine orders alone.

## D-191 · 2027-01-01 · Every other sea in plainer words *(Evan asked for it, wording drafted)*

Evan said to rewrite everything else the same way, the text shared by every sea and Clara's tutorial cards included. Extra
length in conversations is welcome, because it “helps with clarity and world-building”. Boats, captains and event
cards stay short.

Keep Evan's own lines as they were, and list the ones that could use an edit for Evan to decide. Give each sea a page in
reading order in `docs/`, and a commit of its own with the tokens it took.

## D-192 · 2027-01-01 · Ur-Gamesh in plainer words *(Evan asked for it, wording drafted)*

Do for Ur-Gamesh what D-193 did for The Reasonable Sea, which Evan called “much improved”. Each request now says
what is wrong, what the player should do and that the island is the reward. This makes the sea about a fifth
longer, so a hello and a request more often take a page each.

Replace the old [words page](docs/ur-gamesh-words.md) with one in reading order, and drop the test that held the
lines to the table in [Saying more](docs/backlog/saying-more.md). A test now fails when a line in the game isn't
on the page.

## D-193 · 2027-01-01 · The Reasonable Sea in plainer words *(Evan asked for the polish, wording drafted)*

Evan found the writing “a little muddy and nonsensical” and asked for the dialogue and text to be polished
with the plot left alone. Have each speaker say who or what they mean, what they want and what the player gets
for it, then make one joke about that. This costs some of the sideways humour of the first draft.

Keep Evan's own lines as they were. Read the whole sea in [one page](docs/reasonable-sea-words.md).
The game still reads `src/content/seas/reasonable.ts`. The page is a copy and can fall behind.

Give the Docent's offer a turn of its own, so the names fit under a short question. Put the speaker of each
story beside its name on the button and only the name on the stone. Say why the necklace comes back before the
player drops it too close. Have the Docent answer the choice before the page names the perk.

## D-194 · 2027-01-01 · Cards that fit, and old fights that can't be won *(Evan asked for the cards, details drafted)*

Evan asked for the HUD to manage without scroll bars, and for any that are needed to match it. When the cards on the
left don't all fit, set them closer: each gauge's picture goes beside its number without its name, the flagship
leaves out what the compass card says, and a captain's ship takes one line unless it is selected or in trouble.
A short window with several captains still has one bar, drawn like the gauges.

**Rejected:** the tight layout for everybody, which loses the names of the gauges where there is room for them; hiding
the bars, which hides that there is more.

A save can be in the middle of a fight for an island that has since been given a story, or is in a sea where nobody
fights. Open it with the fight called off: both sides go home and the island stays as it was.

**Rejected:** letting the fight go on, because winning would take an island past its story.

## D-195 · 2027-01-01 · Marks for things to do, and yarn in Greenwood *(Evan asked for both, details drafted)*

Evan asked for islands to show whether there is a quest on them and whether it is complete. Hang a mark off the
corner of the island's name: a solid “!” while somebody there has something to settle, and a tick in a ring once it
is settled. They differ in shape as well as colour. The same mark is beside the name on the island's card, and the
first line of the key says what both mean.

Mark an island as soon as it is on the chart, before its contact has been met. Leave a ruler's island unmarked until
its conflict comes to a head (O1a). Settling a request, buying the island and taking it by force all count as done,
unless the contact keeps asking. A smaller errand on a ruler's island shows on its card at anchor, not on the chart.
Nothing is added to the saved game. Go by how far a request has got
and not by where the ship is: once taken on it stays marked until it is settled, even if its next step is elsewhere.

**Rejected:** giving the mark room of its own in the lettering, which pushed fifteen crowded names away from their islands
or over to another side; and marking only islands already visited, which wouldn't help anybody choose where to go.

In Greenwood, hang the red string as yarn: twisted, thicker up close, sagging by how far it goes across, over the
photos and under the pins, with a shadow that falls furthest from it in the middle. Draw the board over the fog, which
had turned it pink.
