# Sea Farer — Product Requirements

You start with a sailboat and enough food for the first few days. The planet is a flat disc
whose sea pours off the edge, and by the end of the game you own it.

Sea Farer is a single-player browser game about sailing, gathering, crafting, fighting and
holding territory. Its tone is wry science fiction: deadpan, bureaucratic, and full of ancient
machinery nobody understands.

> Status: requirements settled by interview on 2026-12-26, with a second round after the M1 playtest
> the same day and a third on 2026-12-27 (decision logs in §14 to §16, trade-offs in `DECISIONS.md`). Progress is tracked in `TASKS.md`. Numbers marked *start value* are guesses to
> be tuned by playtest and by the balance bot.

---

## 1. What the player does

**Local play.** Dev and stable share a browser library, with one writer per game.
Saves keep market visits alongside character names, service records and first claims.
Keep stable pinned to the fleet
build until the first passing PR, then follow passing release tags. Ask before stable takes over a dev game.
Keep dev orders parked across that visit unless the player replaces them.

**The first voyage.** Start under sail at Arcadia, on the high side of the rim. In the
Reasonable Sea you can fetch goods yourself, then link a claim to Arcadia and share its
stock. Build a cutter for a safe first crossing either way, or take a battering in the
sailing skiff. Steam is one sea out.

1. **Sail** a disc of islands in real time, working with wind and current.
2. **Gather** by anchoring at a site and letting the crew work while the boat sits exposed.
3. **Craft** gear, weapons and eventually bigger ships.
4. **Meet** other boats: trade, talk, ignore or attack. Fights are turn-based on hexes.
5. **Claim** islands, then whole regions. Keep them fed and guarded. Visit islands cut off from the network.
6. **Win** by controlling twelve regions and settling matters at the hub (§11).

You can make your first claims without a fight. There are no pirates, storms or hostile
ships in the Reasonable Sea. Make muskets for the voyage.

## 2. Design pillars

- **Every boat was once a sailboat.** Power is earned in visible steps, and each step opens a new
  kind of decision rather than only a bigger number.
- **Holding is harder than taking.** The empire always needs something. Neglect is a choice with
  warnings attached, never a surprise.
- **The map is the game.** Wind, current, islands and borders should be readable at a glance.
- **Straight face, foul mouth.** The world is absurd, and the people who run it haven't noticed:
  officials, notices and the machine stay stiff and deadpan. The people who work it have noticed, and
  say so crudely (§12). It is only mildly odd near Arcadia and gets stranger as the seas get harder.

## 3. The planet

- **Shape.** A tilted disc, 51,500 units from the hub to the edge. Hubward and rimward mean
  toward the centre and the edge. Turnwise is clockwise on the chart, widdershins the other way.
- **Size** (D-136, D-139). The chart has 25 seas. The eight islands of the
  Reasonable Sea sit at the top of the chart. One rim sea, eight steps turnwise, sits 3,400
  units closer to the hub than the others.

  | Ring | Seas | Distance from centre in units | Islands per sea |
  |---|---:|---:|---:|
  | Rim | 12 | 46,500 ordinarily | 8 to 10 |
  | Deep | 8 | 28,750 | 1 or 2 |
  | Inner | 4 | 12,450 | 8 to 10 |
  | Hub | 1 | 0 | 1 |

- **Stopovers** (G3d, D-154). New games have [eleven clusters](docs/backlog/stopovers.md)
  of three or four islands, seven on the rim and four between the inner seas. Sail past
  or stop to mend, trade, gather or fight. Each has the difficulty of the harder sea
  beside it. Games begun before stopovers keep their open water.

- **[Not Amused](docs/backlog/not-amused.md)** (D-176) replaces The Expected Hill
  between The Afterglow and The Small Hours wherever that stopover exists. Crape sells
  black sails to passing ships. Elsewhere the first landing is King Wilf's funeral.
  Hold Crape, Long Face and Hold Still to do the dog's voice for Queen Honoria at
  Composure. Do it in public for Comic Relief or in private for Discreet. Neither
  the choice nor the four islands count toward the hub.

- **Difficulty** starts at zero in the Reasonable Sea. Count seas from Arcadia either way round
  the rim. The first two are easy, the third and fourth middling and the last two hard. The
  Bleeding Edge is three seas widdershins. The Place It Breathes Out, directly opposite, is
  the hardest at six. You can turn back and try the other way at any point. The deep and
  inner seas have difficulties seven and eight and both use the hard tables. The hub is
  nine, with rules of its own and a machine under the island.
- **Current** runs downhill from the spring in the Reasonable Sea to the far side. Going home
  is upstream. Water falls over the edge all the way round, with the weakest pull by Arcadia.
  The edge is marked even at home. Going over it costs the ship.
- **One planet, for now** (D-071, D-100, D-101). Everyone starts on Brim Adjacent Again.
  The frozen chart was generated from Brim Proper. New games add the stopovers, then
  [apply the local charts](docs/SEAS.md). Weather, events, other boats and fights vary.
  The generator remains available for tests and bots.
- **The beach at Arcadia** (D-121, D-149). Before landing, the player gives a name and chooses
  Man, Woman or Neither. The game uses “they” for Neither. Changing gender in Settings takes
  effect at once for that character and keeps everything earned. Older saves open as Neither.
  Arcadia, formerly Mild Biscuit, is the home island in the Reasonable Sea. It has enough of everything.
  Other powers have never found it worth conquering. Clara, a cheerful, guileless farm woman
  of thirty, takes the declaration of conquest in stride and offers to help. Accepting starts
  her tutorial cards. The player can stop them on any card and turn them back on in Settings.
  Resuming or importing a game goes straight back to play.
- **The Reasonable Sea** (D-156). After the beach, Clara offers to surrender. Arcadia already
  counts whichever way the player answers. Press **C** for each island’s problem and **F** for
  local talk about machines and the statue. The mangle props up Herschel’s roof so Beth can
  have Gordon back. Lisa’s necklace slows the boat until it goes overboard. Drop it near her
  beach and it washes up by morning. Claiming by force here is a show of arms. Nobody gets
  hurt. A leaking boat stays afloat here, though the rim still takes it.
- **The plinth** (D-156). With all eight islands held, the Docent offers a chisel. Pick one
  of seven stories for Local Colour, the best prices or presents from that island and a short
  sulk elsewhere. Carve your name for Household Name. Strangers know you and charge more.
  Leave the stone blank for Nobody in Particular and a seat beside the Docent. Each answer
  changes the greetings and leaves FREE FRUNKLE under the inscription. Nobody knows who he is.
  Perks from different seas add up. See [The Reasonable Sea](docs/backlog/reasonable-sea.md).
- **Ur-Gamesh** (D-142). One sea turnwise of Arcadia, the chart turns to wet clay edged in glazed
  brick. Each of its [nine islands](docs/backlog/ur-gamesh.md#the-islands) has its own drawing and
  contact. Even on a shore without a market or a holding, the player can anchor and go ashore
  to meet them. Older games keep The Last Dry Thought and its island names.
- **The sacrifices** (D-143). The first landing in Ur-Gamesh burns one temple in self-defence.
  Settle the eight contacts’ problems, buy their islands or take them by force. Once the player
  holds all eight, King Shumeb sends for them wherever they are. The invitation can wait.
  Burning every temple grants Iconoclast and frees the people on the shores. Keeping the
  sacrifices grants Devout and leaves the player to supply travellers or prisoners. Both
  decisions hand over Gamesh and change how the powers receive the player. The perk
  takes no level choice. See the [dialogue](docs/ur-gamesh-words.md).

- **People remember** (P10, D-146). Bernard came with the boat. He takes no berth or
  wage and stays through a wreck. The cook for hire is his mate. After Ur-Gamesh Bernard
  wants to know why, and Ilshu files the answer. Clara writes twice. Land at Arcadia
  to meet Temmet or Ilku, then visit the islands again. The contacts remember how the
  player claimed them. Force holds up their second conversations ashore. Hadda, Temmet
  and Sister Belet can each be won round once and will then be civil. Buying back
  their islands keeps gifts for amends and skips their purchase speeches if the
  player already settled their problems. See
  [Ur-Gamesh, again](docs/backlog/ur-gamesh-people.md). A turn holds up to about
  sixty words and ends at a sentence or a marked break (D-147). The opening and
  greeting get a page of their own if the first turn won't fit. Press **Go on**
  to read the next turn. Answers appear on the last one. Each turn survives a save.

- **[Tena](docs/backlog/tena.md)** (D-158). One sea widdershins of Arcadia, red horses
  and stitches cover a sky-blue chart. Hold eight islands to face Ogdo. Beating him
  opens the choice that hands over Ordan. Declaring conquest helps with demands
  elsewhere and costs stability in Tena. Taking the mandate brings boarders, grumbling
  between conquests and a worse standing with the Bureau. Neither earns a blessing.
  **I AM TENGIS** leaves the choice open and the nine sons asking for money.
  Chimeg teaches throat singing on Suun. At Gants a player who chooses Neither can
  take Sarnai on with her own horse boat at ordinary wages, free of the hiring fee
  and captain limit. Oyuna takes over on shore.

- **Mai Tai Town** (D-159). Two seas turnwise of Arcadia, Lenny meets the player
  on a seaside postcard. The forest on Lost Flip-Flop can put twelve years on
  the calendar in a moment. Each of eight islands supplies one ingredient.
  Mix them at Last Call. Serving the drink sends the guests home and earns
  Last Orders. Pouring it out earns On the House and puts Admiral Delphine
  on the player's trail in the warlords' seas. Every blessing is harder to win
  while she hunts. Beat her or fetch the eight again and give her the drink.
  Drinking it yourself costs a ship and leaves the choice open. The squall
  comes at four even when the party is over.

- **Free Frunkle** (D-159). Let the monster out of the vat at Proof and it
  sometimes wrecks an attacker. A Skeptic puts it down to a wave. Look for
  the extra line wherever FREE FRUNKLE appears, including on the plinth
  once the Reasonable Sea has its inscription.

- **Kopekiya** (D-160). Two seas widdershins of Arcadia, a grey form covers
  [nine islands](docs/backlog/kopekiya.md). Fenya meets the player on the first landing.
  Fish up SHOES and return it at Nakhod. Kotel sells cheap coal and a steam engine.
  Zoya writes a resume at Nul. Recruit Osip as an ordinary hand at Kopirka.
  Dodge drifting ice and answer inspectors until the sea is settled. With all
  eight other islands held, collect the missing files for Odarka or have Zoya's
  order copied and stamped. Both choices give Blankograd.
  Bureaucrat helps with patrols and treaties. Firebrand brings cheaper hands and
  warm towers. Older games keep What the Tide Kept.

- **Greenwood** (D-161). Three seas turnwise of Arcadia, nine islands are pinned to a
  corkboard, with red yarn sagging from pin to pin over them (D-195). Anchor to bring a photo into focus. Watch for fog, drifting logs and a
  bed breaching in deep water. Gary meets the first landing. Bev can have all seven
  neighbours and both agents round for tea if the player helps everyone in time.
  Hold the other eight islands to settle [Room 6](docs/backlog/greenwood.md) or
  fight both agents. The survivor gives Believer or Skeptic. Force wins the blessing
  alone. Volunteering once costs a wreck and leaves the agents arguing.
  A Skeptic reads different descriptions on the cards for Mr. Quill, Reg,
  Peg and Mittens. All four still speak (D-184).

- **The Bleeding Edge** (D-162). Three seas widdershins, the night market has nine
  islands. On the first landing Loosi falls into dinner. Hold the eight islands around
  Slurp by agreement, purchase or force, then go to Slurp. Outlast Loosi on the Ride
  or insult the sauce and beat her at sea. Only the Ride pays Bettany. Both wins
  give a blessing and the choice of Handrail or Edge Rider. The rail stops the
  player's ships in this sea. Edge Riders can lose a chase at any edge and sometimes
  lose a hand here. Watch for joyriders and silent ships crossing the bow.
  See [The Bleeding Edge](docs/backlog/bleeding-edge.md).

- **[The Small Hours](docs/backlog/small-hours.md)** (D-163). Five seas turnwise,
  the night before the New Year Festival has lasted eleven years. Anchor to open
  a numbered door. Tinder sells a big lamp to help you see the moving rocks.
  Ask Bertram on Log about kissberries, then go to Lintel. The field costs one night.
  A berry eaten later brings back one memory wherever you are. Herschel’s spare
  apology wins round one person after force or starts Grug’s poem.

- **Grug’s blessing** (D-163). Hold the eight islands round Flue. Beat Grug at sea
  for Good Riddance or help him apologise for Let Off. A wary Grug asks for a
  fourth line. Let Off excuses the first offence in each sea, including a
  Kopekiyan inspection. Morning comes and all nine doors open. **BURN THE GOAT**
  also wins Flue and the blessing. It stays dark, the player gets neither
  perk and the monsters follow them to other seas.
  Older charts keep The Long Downward.

- **[The Afterglow](docs/backlog/afterglow.md)** (D-164). Four seas turnwise, the chart
  becomes an orange and turquoise emergency pamphlet. The dead welcome the player on
  any of nine islands. Wait for a casserole or let them follow along the seabed.
  Hold the eight islands outside Well Away by agreement, purchase or force. Teen Wibble
  finds the switch even if the player never helped her. Norman's button takes everybody's
  eyebrows and leaves the choice open. Leave the machine on for cheap glow and Second
  Wind. Each hand lost in battle or overboard on the Ride gets up once. Make
  the choice on the Afterglow shelf. Switch off and chase Plongar down for
  All Clear. Against an Edge Rider he heads hubward (D-184). Retry there
  if he escapes. The ruins become gardens, glow sales
  stop and the Attendants think less of the player. Either ending gives Well Away
  and one blessing. Earlier charts keep their old islands.

- **[The Neighbours](docs/backlog/neighbours.md)** (D-165). Four seas widdershins of
  Arcadia, four peoples have drawn a quarter of the chart apiece. Ask any of them
  about the ladder. Hold the eight islands round Between and Magda Mostly offers
  her job. A wary Magda wants a signature or brings a tougher ship. Take the
  job for Common Enemy, loyal islands and a bad name abroad. Beat her
  with four quarrelling guests for Good Neighbour, mixed crews and letters asking
  for rulings. Either way, keep her blessing and Between. YOU'RE ALL THE SAME
  starts a yearly holiday and leaves the choice open. Older charts keep their names.

- **[The Place It Breathes Out](docs/backlog/breathes-out.md)** (D-166). Opposite
  Arcadia, a lighthouse turns over a black chart. Each time the player washes up,
  another ghost joins the others in the lamp room. Hold the eight islands round
  Bated and read Agnes Hark’s file. Beat her and answer the water for On Speaking
  Terms. Ask for wind once each visit, at the risk of being heard when creeping up
  on a ship. Or tow the lighthouse to the Mouth for Not a Word. Ships notice the
  player later and the player’s fleet goes slower outside the Reasonable Sea.
  Either ending gives Bated and one blessing. BOO leaves the choice open and the
  sea with hiccups. Older frozen charts keep their holdings and gain Bated.

- **[Blue Murder](docs/backlog/blue-murder.md)** (D-167). Five seas widdershins
  of Arcadia, Queen Skathe fights the tide twice a day. Low water bares rocks
  and paths between islands. Tena teaches the song for Refrain. Hold the seven
  islands round Highwater and challenge Skathe for Seeing Blue, or finish
  Mai Tai Town and keep it to take her there for Day Off. A boat can take
  her instead. Either way the player gets Highwater and one blessing.
  YOU AND WHOSE ARMY? brings crabs and leaves the choice open.

- **[Inherent Vice](docs/backlog/inherent-vice.md)** (D-168). A piloted frigate can reach
  Alibi and Motive in the deep. Lucky Strake has a case and a wall of evidence
  drawn from the player's travels. Hold Motive to call everyone into his office.
  The case can wait. Settling it gives Alibi, one of the eight deep settlements
  and either Case Closed or Open Question. There is no warlord here.
  Watch for a grey boat, the Interchange and a painted horizon.

- **[Over My Dead Body](docs/backlog/over-my-dead-body.md)** (D-169). In the deep,
  Curfew is always at midnight and Glare is always at noon. Describe Countess
  Ottoline to Meret or buy or take Curfew. Carry six letters between the two
  islands or leave the rest in a biscuit tin. At Glare, sit down to dinner.
  Give the Callers a list of people you have met for Friends in Old Places.
  The people they kill are gone for good. Their islands keep working. Whoever
  takes over inherits any unfinished problem, even one that comes back. Make
  everybody a member for Card-Carrying and choose a nip or a wrap. Either
  choice gives Glare and settles one sea in the deep. I CAN'T DIE EITHER
  costs the ship and leaves the choice open.

- **[Pleasure](docs/backlog/pleasure.md)** (D-170). In the deep, follow the carpenter
  into the black house on Tender. Three days into the deep with a pilot, the
  jar turns up aboard if Tender is still out of sight. Open it to go there,
  keep it for later or sail to the quay. Find the kindness in three torments and thank
  the Order for each. SCRUM MEETING takes six hours and settles nothing. Thank
  Dame Agony for Many Thanks or tell her for Sincerely. Force gets the island
  early and hurts Twinge. Only the choice settles the sea. Josette goes home to
  Arcadia, for good or for a fortnight. Clara writes.

- **[Fixing To](docs/backlog/fixing-to.md)** (D-171). The pilot speaks on the way in to either porch.
  Sit with Purl on Theirs, buy the island or take it by force. Read Harlan his
  page on Ours. Four people know enough between them to save the porch if
  you can sail the flag under it. Claim the credit for Never in Doubt, which
  lets you claim an island before you solve its problem. Leave the credit to
  nobody for I Stand Corrected, which lets you change an earlier answer.
  If the new answer uses a gift, you spend it on the last Go on. Taking
  back an answer never gives a spent gift back.
  Each works once per sea. Stopovers give no extra uses. Either way you get Ours. The two islands count
  as one deep conflict. The test picker lists all eight deep seas after the rim.

- **[Much Obliged](docs/backlog/much-obliged.md)** (D-172). Eleven knights
  challenge the player on their first landing in the nobles’ inner sea. Hold
  eight islands to joust for High Dudgeon. Each costs Ribbersheath ships.
  Winning takes his castle. THROW THE SNAIL moves it and leaves the joust open.
  Let the line move up for help from knights and higher wages, or take the curse
  for interest and another life aboard. The edge still takes the ship. The snail
  can end the curse. Settling Swoon brings The Distress. Send Brother Fig from
  Blot to paint [in the margins](docs/backlog/marginalia.md) across the disc.
  A wet snail points the way the real one went.

- **[Finders Keepers](docs/backlog/finders-keepers.md)** (D-173). The Company's inner sea
  has a sheet-metal chart and nine islands. Raiders give receipts and leave when a raid
  costs more than the hold is worth. Maud sells a one-seat gyrocopter for scouting in
  the same sea. A heavy storm means putting down on an island. Hold eight islands to
  start the chase. WHAT'S THAT BEHIND YOU? swaps the islands' belongings once.
  Stop Going Concern and label it to take the port. Tell the Receiver for Lost and Found, better prices
  and the return of lost goods. Moll's note from Tideline can go with the mitten.
  Keep quiet for Losers Weepers and the right to take
  unattended ships and cargo outside the Reasonable Sea. In Company waters
  diving or flying leaves the hold open to raiders unless a captain stands guard.

- **[The Asylum](docs/backlog/asylum.md)** (D-174). Anchor at any of the nine islands
  in the Attendants' inner sea to be admitted. Leave with a clipboard. At Welcome,
  hear out the patient, then sign, walk out or pull the plug. Teen Wibble at the
  Pile has more to say. Hold the eight islands round Observation and take the
  patients through the padded fleet in a leviathan or in two frigate trips.
  Read the handbook at Observation to defeat the Attendants. The choice can wait.
  Hang Peat’s other ENGAGED sign to let the night round pass. Otherwise it
  brings its hand back at dawn. If someone filled the berth,
  both stay aboard and hiring waits for a vacancy.
  Open House gives food, repairs and shelter in every harbour, even at war.
  Visiting Hours lets you lock up beaten captains and release them again.

- **[The United](docs/backlog/the-united.md)** (D-175). On new charts the Bureau's
  inner sea has ten islands. The posters peel as the eight dictators move to
  Vacancies. Once all eight arrive, hold an election there. THERE'S ONLY ONE
  CHAIR leaves the music playing and the vote open. Hold all nine islands round
  Datum and lead the Bureau's ships over the sandbanks. Reach the office to beat
  the Bureau. The girl will wait for an answer. Plain Soundings shows depths and
  wrecks across the disc and raises harbour prices. Never Better keeps islands
  loyal and substitutes official reports until the player visits.

- **[Up to the Hilt](docs/backlog/up-to-the-hilt.md)** (D-177). On the fifth crossing
  widdershins, sail past the guards, buy a pot or find out why nobody bows. Hold
  Offence, No Offence and Breath and hear all three secrets. On a bought or taken
  island ask about the sword. At Redeemable, DRAW! leaves both choices open.
  Open the doors for Open Hand and honest dealings, or umpire nine hours of war
  for Hand on the Hilt and a risky bluff. Mrs. Oribe sells real swords for boarding
  from level six after either ending. The stopover counts towards no other sea.
  Charts with The Buried Hand keep their four islands and holdings under the new
  names. **Begin in another sea** lists both stopovers after the inner seas.

- **Island contacts** (D-122, D-133, D-148, D-158 to D-177, D-186).
  Going ashore in the Reasonable Sea,
  Ur-Gamesh, Tena, Mai Tai Town, Kopekiya, Greenwood, The Bleeding Edge, The Small Hours,
  The Afterglow, The Neighbours, The Place It Breathes Out, Blue Murder, Inherent Vice,
  Over My Dead Body, Pleasure, Fixing To, Much Obliged, Finders Keepers, The Asylum,
  The United, Not Amused or Up to the Hilt brings a greeting.
  Where the speaker has a portrait, the words and answers scroll on the left and the
  picture stays on the right. On a narrow page or at double text size the picture
  goes above the words. Without a picture the place, sea and crew's name for the
  island go above the words. The buttons follow the last line.
  Each speaker starts a line with their name in bold. Signs and stage directions
  have lines of their own. A story decision with a result to report waits on
  **Go on**. Enter turns the page. Number keys on the top row or keypad choose
  the answers shown in conversations and claims, as on event cards. Typing in a field
  takes precedence. Resume brings back the reply. The result goes into **What has happened**
  once, without repeating the same line over the chart. A picture of the outcome
  takes the portrait's place. The first fire and the burning of all the temples
  show the burning temple while the crew tells what happened. Purchase and force run across the page below. A harbour
  greets the player on its first tab. The chart keeps its small round portraits.
  Elsewhere you can sail, trade, gather and fight.
  A visited market or owned settlement also shows its contact on the island page.
  Use local goodwill for a wary, neutral or warm reception, and stability at holdings
  without a market. Clara welcomes the player warmly at home unless she’s sulking. With the flagship
  anchored, open Claim (C) for the separate claim conversation. At Lignite Mountain
  (formerly Nearer Umbrage), Herschel warns about coal dust. The player can work the coal site independently. Founding an outpost needs
  supplies and a hand. Confirm the cost before Herschel hands over responsibility.
  At Birch Landing (formerly Damp Shin), Beth asks what the player can offer. This timber
  harbour retains its agreement and force options. Trading alone never opens Claim.
- **The other local shores** (D-123). A folded-arm Art Deco statue towers over
  Monument Island. The docents keep watch, afraid to leave a man whose name is lost.
  The first anchorage brings the inscription story. The Docent hears claims there.
  Demeter of Lesser Arcadia boasts of the market and harbour. George of Sabot worries
  about the future of weaving. Lewis watches the only tree on the Island of the Old Man
  return each morning until the player says sorry and asks it to stop. Then the tree gives
  news of unvisited seas and the natural timber supply ends. An industry can still make timber.
  Lisa and the farmers of Widow’s Kettle make gold jewellery.
  Dark mine runoff streams from Lignite Mountain. Logs drift from two river mouths at
  Birch Landing. Both effects leave yields and sailing unchanged. Saved games keep their chart names,
  visits, ownership and completed stories.
- **Flagship identity** (D-125, D-149). Label the flagship with its ship name and, underneath,
  the character’s name and title. Five levels each give the wanderer, peregrine and boss.
  Level 12 remains the cap. The [six later ranks and the conquest title](docs/backlog/player-gender.md#decided)
  follow the character’s gender. Holding every claimable island with no surviving rival power
  grants God Emperor, God Empress or God Throne at any level.
- **Depth** (D-136, D-137). The seas are shallow at the rim, deepest in the broad belt of
  ocean in the middle, then shallow again toward the hub. Each group of islands has a
  shallow shelf, with deeper water between shelves. Darker water means greater depth.
  The chart shows what each rim crossing takes (§6). Warn when the present course and
  speed would carry the ship into water it cannot handle within a second (D-128).
- **Passage time** (G3c). Aim for three to five minutes at normal speed going out in the
  smallest suitable ship. The [survey](docs/new-disc-survey.md) measures the median from
  shelf to shelf in fair weather. Sailing from anchorage to anchorage, beating into the
  wind and waiting out storms can take longer.
- **Themes.** Every region outside the hub has one of six themes (§12), chosen by the seed
  and weighted by difficulty. A theme decides which sites are common there, the colours
  of the chart and what is drawn on the islands. You can tell where you are by looking, and what a
  region is good for before you anchor.
- **Discovery.** You start with a rough chart: regions and the rim are drawn, the rest is blank. Islands
  appear once sighted, and their sites once you have been close.
- **Pink neon** (D-152). Any sea can have one sign reading “LOOSI IS A GREAT RIDE”.
  It comes and goes out of sight. It shows at local scale on a charted shore, even when
  looking around far from the ship. The crew asks “Who the fuck is Loosi?” once.
  Flicker also has its own permanent sign and FREE FRUNKLE. Tell Loosi about the
  missing R for more signs around the world (D-162).

## 4. Sailing

- Top-down view. Steer left and right; set sail to furled, half or full.
- **Wind** follows a sailboat on every heading in the Reasonable Sea. Elsewhere it varies by
  place and time. The boat is fastest with the wind right behind it and
  cannot sail within 45° of straight into it, so going upwind means tacking. Point too close and the
  sails go slack, the boat loses way, and the crew rows the bow around: slow, but never a trap.
- **Current** moves the boat whatever the sails are doing, unless it is anchored.
- **Weather** (D-138 updates D-074 and D-095). Cloud and storms move with the prevailing wind,
  even over uncharted water. A storm reaching the Reasonable Sea continues as cloud. The world
  view shows a faint mark at each storm's centre. From zoom 0.055 to 0.07 those marks fade out
  as clouds, storm outlines, rain and arrows showing their direction fade in. Cloud cuts the
  sunlight under it. Storms come in strengths (*start value*: three). What they do depends on what
  drives the boat (§6):

  | | Under cloud | Weak or middling storm | The strongest storms |
  |---|---|---|---|
  | Sail | Nothing | Sails rip if she isn't anchored | Sails rip and the hull suffers if she isn't anchored |
  | Solar | Less charge from sunlight | Can't move, no damage | Can't move, and damaged if not anchored |
  | Horse paddles | Nothing | Horses stop | Horses stop and the hull suffers if unanchored |
  | Steam, diesel, nuclear | Nothing | Slower, with higher fuel use for steam and diesel | Slower, with the same extra fuel use and hull damage if unanchored |

  **Anchoring** protects the boat from storm damage. Leaks and wear in unsuitable water
  continue. At a safe anchorage **wait it out** runs the clock quickly until the storm has
  passed. The crew eats as usual. The wait ends early if a
  boat comes alongside, a raid starts or food runs low. Other boats live under the same weather
  and can founder in storms. A fresh wreck has a distinct chart mark and disappears after a
  short time. Anchor beside it to take salvage. Existing wreck sites remain in place.
- Within landing range of an island, boats can make at most half ahead.
- Heavier boats turn wider, and a full hold costs up to a quarter of your speed and turning.
- **Hitting land damages the hull**, by speed: a nudge scratches, full sail cracks it. A holed boat takes
  on water and sinks if it isn't patched or brought home. No single hit sinks a sound boat.
- **One zoom.** The wheel, the + and − keys and two buttons on screen all run the same zoom, without a
  break, from the deck out to the whole disc. The helm starts by following the flagship. After a
  drag or zoom toward another location, keep that location in view up to maximum zoom (D-126).
  The Ship button or R returns to the helm and resumes following. M still jumps
  straight to the whole disc and back. The two ends have names for talking about them: the **world**
  view is the whole disc, which the game calls the chart, and the **local** view is the sea around the
  ship. Zooming in from the world view goes toward the pointer, so any part of it can be looked at
  closely without sailing there.
- **Pause** at any time; menus pause the world. Fast-forward at 2× and 4× for long passages.
- A game day lasts 4 real minutes at normal speed (*start value*).

## 5. Gathering and crafting

- **Sites** sit on islands (timber, fibre, ore, provisions, coal, bitumen, oil, glow) and at sea (fish, salvage, glow).
  Anchor beside one and the crew gathers over game time. Other boats can find you there.
- **An ordinary island has one to four sites**, by its size (*start value*), leaning toward whatever its region's
  theme is known for (§3).
- **Home has the basics.** The home island has timber, fibre, ore, a coal seam and a garden, with a shoal just off
  it. Its sites are modest and safe. They never notice you or offer a strange trade. To make
  muskets, bring back salvage from a wreck or a port. You can do that in the Reasonable Sea.
  Bigger yields and glow are more common in harder waters.
- Sites **run down and recover**, so there is a reason to keep exploring.
- In the Reasonable Sea, select the flagship or a deployed captain and click a known
  resource to sail there, anchor and keep gathering into that ship's own hold. Wait for
  stock, hold space or reopening. A new course or **Stop harvesting** ends the job.
  Allow for hull width when planning coastal routes. Aim for open water inside
  gathering range and anchor as soon as the site is in reach.
  Keep a diverted captain's route paused until the player resumes it.
- At the last warning, show the ship and resource with a prominent **Stop harvesting**
  button, even if the ship is off screen. Continue gathering until stopped. Clicking
  an ordinary message tag dismisses it. Preserve the actions on the tag and allow later
  warnings to appear.
- **Pushing your luck.** The longer you work a site, the more it notices. Staying turns up better things,
  and eventually a **strange trade**: something that both helps and hinders, and stays until you deal
  with it. A passenger who eats as much as the crew, though the wind favours you while they are aboard.
  In the Reasonable Sea, ordinary sites take twice as long to reach the limit and risky loads
  have half the usual chance of a strike. A calm claimed shore is safe. Offshore sites keep
  their own risk. Existing closures run their course.
- **Provisions** run down with days at sea. Running out makes the crew slow, never dead.
- **Holds are limited.** What to carry is a decision.
- **Store cargo and resupply** (D-129). At anchor at home or a claimed settlement, Q
  unloads freight into shared stock (local shelves while unlinked), fills the provisions hold to 18 and takes up to
  eight units of suitable fuel. Steam takes coal first, then bitumen, then timber. Diesel takes oil.
  Draw from the same stock for provisions and fuel. Leave any excess aboard when the
  shelves are full. Show the goods stored, taken aboard and left over.
- Raw goods become refined goods, and refined goods become gear, at ports with the right workshop. Jobs
  take game days, so you line them up and sail off.
- **The workshop is one screen and one queue** (D-078; Evan, 2026-12-28). The stores are at the top:
  what is in them and in the hold, with the buttons that move goods across. Below, recipes are on
  the left, under tabs by kind, and the queue is on the right. **Boats** are a tab, which takes the
  place of the shipyard's page, and so are **home's improvements** (§8). Crew keeps a page of its own.
  - A recipe can be queued as many times as there is room. The queue's room grows with your level
    (§6), and an item takes room by what it is: refined goods one space, a fitting more, a hull or a
    harbour level many (*start values*).
  - Everything waits in the one line and is made in order, one thing at a time, so a hull holds up
    what is behind it. Home's later levels add benches, which work the first two or three at once.
  - Goods are taken when an item is queued, so the queue goes on working while you are away. An item
    not yet started can be moved up or down, or taken off for everything it cost; one in hand can be
    abandoned for nothing.
  - Show each job on one line in a row as tall as its space cost. Drag waiting jobs to
    reorder them or drag them outside the queue to remove them. Keep keyboard controls
    and confirm abandonment of work already underway (D-130).
  - Only what your level can make is listed, and what the next level will bring, shown locked.
  - Each island of yours with a workshop has a queue of its own, by the same rules.
  You start with one port, your home island; claimed and friendly islands can add more. Home itself
  can be built up, level by level (§8).
- **Money** is coin, earned by trading, looting and jobs, and spent on goods, repairs, crew and wages
  (drafted, D-009).
- The first recipes are a bigger hold, better sails and **muskets**, the first weapon, about 30 minutes in.

## 6. Ships

- **Six hull classes** (names for Evan's edit): Skiff, Cutter, Sloop, Brig, Frigate, Leviathan. Real
  names, so the order is clear, with the oddness in their descriptions.
- **Rim crossings** (O2b, D-137, D-151). Read the crossing on the chart and the ship's rating on
  its page. Roughness runs from 1 beside Arcadia to 6 on the far side, the same coming
  back. One step short, she slows and takes a battering. Two or more short going
  outward, she loses half a day and comes back off the shore she left, facing it,
  with hull, people and cargo intact. A captain's ship alone is unavailable for that
  half day. When the flagship is put back, time passes for the rest of the world.
  Pirrig stays aboard until the ship leaves the Ur-Gamesh shelf, either way.
  Both approaches to the farthest sea lead outward.
  She can always turn round for the shore she left or go on toward home, even if she
  loses a fitting halfway. The battering on that return cannot sink her. Other dangers
  still can. The anchor reduces wear. This holds for the flagship and captains alike.
  A claim's trade boat is exempt. At a stopover the same roughness applies to both
  legs. A ship too weak to continue is put back at the stop and can always sail home.

  | Hull | Rim rating under sail | Waters away from the rim |
  |---|---:|---|
  | Skiff | 0 | Shallows |
  | Cutter | 1 | Shallows |
  | Sloop | 2 | Shallows and deep water |
  | Brig | 3 | Shallows and deep water |
  | Frigate | 6 | All, including ocean |
  | Leviathan | 6 | All, including ocean |

  Add one for steam, solar or horse paddles, two for diesel or nuclear, and one if the hull has tar,
  iron strakes or both, up to six. A cutter under sail carries more than a steam skiff but has
  to tack in the next sea. A diesel brig with strakes can go right round the rim.
  Crossing the ocean takes at least a frigate and a way into the deep (§11).
  A leviathan has to break a blockade before a frigate can enter by that side (§11).
- **Crew** is a headcount at first: start with three, hire more at port. More hands means more muskets,
  stronger boarding, faster gathering, and being able to sail a bigger ship at all. Named people
  arrive in M5.
- **Condition is described, not just counted.** Each part has words and a small bar: "Hull: sprung a
  plank", "Sails: in ribbons". Causes match effects: rocks hurt the hull, muskets shred the sails.
- Muskets come first; **deck guns** need a bigger hull than a skiff.
- Each has **slots** for weapons, sails, armour, holds and gadgets. Gear is crafted, bought, looted
  or salvaged, and can be swapped in port.
- Gadgets are recovered machinery: useful, and imperfectly understood.
- Bigger hulls are **built at a shipyard** from refined goods, or captured (§7).
- Keep the chosen ship selected across orders, port visits and encounters until the
  player switches or deselects it. Click an owned vessel to select it. Click another
  vessel to follow its position and hail automatically, slowing before the hail until
  player level 3. A captain calling from a distance can relay a conversation and part
  company. Trading cargo or fighting in person still needs the flagship. A diverted
  captain waits for an explicit order to resume the route.
- On the chart, show the flotilla as expandable rows with hull, engine or rig, fuel,
  hands, cargo, activity and passage progress. Use one row for the flagship (D-127).
  Keep food, coin, emergency repairs and shortages in view.
  Expand that row for individual cargo actions, trades, fuel estimates and crew details.
  On a working ship show the crossing,
  destination, percentage complete, expected arrival and instructions at each call.
  Clicking a known local port opens its chart entry. Owned ports show shelf levels and
  the whole flotilla. A sighted trading port offers directions. Once any player ship anchors
  there, show prices and the route form on future visits to the chart. Actual shore services
  and claims still require the flagship at anchor. On the whole chart, keep the fleet
  above the legend and leave room below the notices for port actions.
- Mark each charted island that has a request to settle with a “!” at the corner of its name, and with a tick once it is
  settled. Repeat the mark on the island's card and explain both at the top of the legend (D-195).
- Stack event cards on the right. Clicking a card or its dismiss button clears just
  that occurrence. Preserve action buttons. Reveal waiting messages as space opens.
- The flagship answers to the helm. On the rim, select it or a captain's ship on
  the chart, click a destination for half ahead or double-click for full ahead. The coast still
  limits speed. Aim for the water off a clicked shore. Take the helm to cancel a plotted
  course. Allow the same crossings as at the helm and warn of a battering before
  setting out. A flagship dropping anchor on arrival counts as a landing just
  as it does at the helm. A captain waits there until the player resumes orders (§9).

### Power

Any hull can take any drive (P3, P4, D-072, D-151). Start and wash up under sail.
Home builds every hull under sail and sells a ready sailing skiff. No harbour in
the Reasonable Sea fits an engine, even with a shipyard. It can mend and fuel one
or replace it with sails. Old games keep engines aboard and on the queue. An unused
free refit lapses. At your own harbours farther out, refits depend on level and location.

| Power | Limited by | Comes |
|---|---|---|
| Sail | The wind: where it blows, and how hard (§4) | Available from the first harbour |
| Horse paddles | Provisions. The crew takes over slowly when they run out | Level 1, from Batu at Boroo only |
| Steam | Coal and bitumen burn equally long. Timber goes half as far | Level 2, one sea out |
| Solar | Sunlight. A battery charges in the sun and runs her for some hours of night or cloud, slower as it runs down | Level 3, two seas out. Checkout sells it as a sun deck |
| Diesel | Oil from sites or ports in middling and hard seas. Faster than steam | Level 5 at a shipyard outside the Reasonable Sea, at Stumpage or at Brake |
| Nuclear | Runs for ever without fuel. Shows at night | Level 8 with a part from a relic or the hub at a shipyard outside the Reasonable Sea. While the machine runs, Wibble fits one at the Pile for coin and glow at any level, without a yard |

A nuclear crew can catch scrap-sickness anywhere. Glowing water and warm rain in
The Afterglow do the same until the machine stops. The crew gets a warning, then
glows at night and slows the ship until a rest at a harbour. Nobody dies of it.
Ida's lead lining at Tick keeps it out at a small cost in speed. A fitted core
keeps running when Wibble's shop shuts. Glow in the hold is safe.

Every ship has a separate provisions hold. Steamers and diesel ships also carry fuel
outside the cargo hold. Only overflow counts against cargo capacity. A refit that
changes the fuel type waits until any displaced goods fit in cargo.
Each drive handles weather differently (§4). All numbers are start values (D-073).

At Brake, Dunmore sells an edge keel, strengthened hull, brig, diesel engine
and frigate for coin, without a shipyard. The ships start under sail at Brake.
The brig and diesel need level 5 and the frigate level 7 (D-162).

In Ur-Gamesh the priests sell bitumen at each standing temple. A fire opens a pit
there instead. Temmet on Qarit takes bitumen to tar a hull at level 2 and sells a
sailing sloop at level 3. Ennan on Erubat fits steam to any hull at level 2.
Dust storms here leave clay on set sails. The ship slows until the crew scrapes
them clean at anchor. Gatherers hunt travellers until the choice at Gamesh.
The player can outrun them, pay a toll or fight under the usual rules (D-144).

At Stumpage in Greenwood, Bev fits iron strakes at level 3 for 150 coin and diesel
at level 5 for 400. She sells a sailing brig at level 5 for 450 and a sailing
frigate at level 7 for 950. No shipyard of the player's is needed (D-161).

### [Things that matter in another sea](docs/backlog/things-between-seas.md) (D-180)

A spare apology, a good bottle, a blank form and a jar of silence each
work once. Go back for another after using one. Herschel only wrote one
spare. These things and Peat’s sign stay with the player through a wreck.
Bitumen for Jory’s bell and Bev’s long box for Ottoline travel as cargo.
Bev sells the box at level 5 for 40 coin. Tinder’s lamp lights both dark
seas. Hob’s horn clears the Interchange and opens a gap in a Bureau parade.
The ordinary ways through stay open.

### Experience and levels

There are two kinds (D-076).

- **Yours.** One level for you as a seafarer, earned by whatever you do: miles sailed, places found,
  goods gathered and sold, fights won, storms weathered, islands claimed. A level is needed, as well
  as the price, for each **bigger hull** and for **diesel and nuclear** except at the Pile. It also raises how many
  **captains** you can hire and how many **islands** you can hold comfortably. At each level you pick
  one of two **small perks**: a little more speed, a larger crew, cheaper mending, a longer battery
  and the like.
- **Each ship's crew.** A ship's crew gains experience from what that ship does, and a seasoned crew
  sails and fights better. It belongs to the ship: lose her and it is gone. Captains' ships have it too.

The player's level is built first, with the workshop (§5), because the queue's room and the recipes on
offer go by it (D-079). Perks, crews' experience and the gate on power came with M12 (D-098).

Your level and the harbour (§8) decide what you can build. Sellers ask the workshop
level for ships, engines and fittings (O2c). For goods of that kind only a seller has,
the levels from one to six seas out are 2, 3, 5, 5, 6 and 7, except for nuclear power.
Supplies, repairs and hiring need no level. Captures and things already owned are yours
at any level. Hull, drive and fittings decide what a ship can cross.

### Submarines (D-175)

Nadia sells a submarine through the hatch at every quay in The United. A ship
carries one. Dive from the flagship and use the helm to explore while she waits
at anchor, exposed to attack unless sheltered by Open House. Watch the air,
mark depths and bring a small find back from a wreck. Each dive gives one
torpedo. Firing counts as attacking the target. It won't fire in the Reasonable Sea. The submarine stays within the
same sea, clear of the deep, the hub and the edge. Return to the ship to trade
or claim an island.

## 7. Meeting other boats

- Traders, patrols, pirates and faction fleets sail the same sea by the same rules.
- Slow to half ahead or less to hail. At level 3 you can hail at full ahead in open water.
- Hailing opens a choice: **trade, talk, demand, attack or leave**. They can hail you first.
- Boats show a rough strength before you commit. Early encounters are matched to your level.
  Harder seas are less polite.

### Fights
- A fight moves to a **small hex map** built from the surrounding sea, including nearby islands,
  wind and current.
- Each turn a ship spends movement and one action. **Facing, range and wind** decide what can fire.
- **End the turn** fires every weapon that bears on the chosen enemy together if the ship still has
  its action. A ship can fire earlier. The map shows all its arcs, including from a planned move.
- Each ship remembers its aim through the fight, starting with **the ship** (guns at the hull,
  muskets at the crew). Aim at the **sails or engine** instead, or **Hold fire** to pass quietly.
  Enemies and captains have the same one action and fire everything that bears.
- Damage goes to **hull, sails, engine or crew**, and each loss changes what the ship can do.
- Actions include firing, bracing, repairing, boarding and running for the map edge. **Boarding is there
  from the first fight**: muskets to shred the sails and thin the crew, then over the rail.
- The button to end the turn shows the same odds and expected damage as firing early, or why it
  won't fire. Both sides show their remaining strength and latest losses side by side. The words
  above the map use the same reckoning as the warning at sea and are read aloud once a round.
  Both warnings give more weight to guns with hands to fire them when a ship with muskets
  is short of crew. At the machine the player sees and hears the work left and the next
  push instead. **Mend the sails** shows the extra moves next turn if wind and crew hold,
  including when there are none.
- Fights start one against one and grow to about three a side with captains.
  Once the lead pirate sinks or surrenders, keep chasing or **Stop pursuit** to win
  and settle the prizes already taken.

### Afterwards
- **Sink** it for salvage, **loot** it and let it go, or **commandeer** it for yourself or, later, a
  captain. You can take anything you can beat, but a big ship is useless without the crew to sail it.
- Your choice changes how factions see you.
- **If you lose:** ship and cargo are gone. You wash up at your nearest port with a basic boat.
  Territory, stored goods and known recipes survive.

## 8. Territory

- **Claims** (H4, H6, D-140). Settle the contact’s problem, buy the island for more or take
  it by force. The contact bears the marks and the island stays harder to please. Where no
  problem is written yet, the old agreements and outposts stand. An empty shore with
  no contact also accepts a show of arms in every sea. It costs the usual goodwill and
  starts the claim at the usual stability for force, with no militia or garrison.
- **Finishing a sea** (O1a). Hold every island but the ruler’s to open the conflict. The
  choice can wait, even through a loss. Deciding it wins the ruler’s island. Where nobody
  rules, hold every island to open the choice. Arcadia counts from the start.
- Hold three islands in one sea to control it and earn a bonus. Arcadia
  counts. Islands in open unrest do not. Only the rim and inner seas have enough islands.
  A claim at a stopover brings its boat and network link. Holding the whole cluster
  gives no regional bonus and counts nothing toward the hub.
- Every holding has **stability** from 0 to 100. A shortage of food or guards can lower it.
  An island off the network can also feel forgotten.
- Falling stability has stages, each announced: **grumbling → raids → open unrest → revolt.** A
  revolt loses the island.
- Linked islands eat from shared stock after their own harvest. They need no visits. When
  food runs out they grumble. Forts, garrisons and buildings still help.
- In every written sea and stopover, nobody raids a claim (H1, D-182). Neglect can
  still cost you the island. In unwritten waters a raid can strip a holding and a rival
  can take it outright. Raids return to written seas with colonies.
- **In canon** (H1–H4), a claim brings the island's boat, crew, better prices, safe harbour
  and use of its buildings and output. Neglect can cost you a claim, but nobody attacks it.
  Defeat a faction first to found colonies, collect taxes and build capitals. A capital
  gives you its sea to defend. Force remains an option for both claims and colonies.
- **Only game time counts.** Close the tab and the planet waits.

### The trade network (D-153)
Arcadia starts on the network. On a claim, the island’s boat asks where to trade. Offer
home and every linked island that leaves a path home, nearest first, with distances.
Change the link later on the chart or under **Your islands** (T). The chart shows every
link. The boat belongs to that island for good and comes back with it on a second claim.

Every connected island shares one stock at once, however far the boat has to sail. At
anchor at any one of them, unload there or pay for improvements on any of them, including
home. Each island keeps its own buildings and workshop queue. Only losing an island
breaks links. Stock stays with home. Every island beyond the gap asks for a new link
and starts with empty shelves. When it rejoins, everything on them goes into the stock.
If a problem declared solved under Never in Doubt has come back, the island sends
nothing, including goods already on its shelves, until the problem is settled.

### Stores and collection
There is one limit per good across the network. Buy a warehouse anywhere on it to raise
that limit everywhere. Keep any surplus if the limit falls. Buy collectors separately
for the island’s resources. Each draws from the same site you work and stops when the
stock of that good is full. It resumes as soon as there is room. The map gauge shows the fullest shelf.

In **The Reasonable Sea**, a player can also buy one of each of five industries at home or
on a claimed island. They work without a matching site. A farm on a coal island supplies
provisions while the seam supplies coal. A woodlot supplies timber, a flax field supplies fibre,
a prospector's shaft supplies ore and a charcoal kiln supplies coal. They work more slowly than
a collector on a natural site, keep their own schedules and share the same storage limits.
Their output joins the shared stock on linked islands. Rare finds and refined goods still require travel
or workshop orders (D-107).

### The home harbour
Home is a settlement, and it grows. It climbs five levels, each paid for in goods and game days like
any building. Names are for Evan's edit; the order and the costs are *start values* (D-065).

| Level | Working name | What it adds |
|---|---|---|
| 1 | Landing | What you start with: finite stores, one workshop bench, repairs, hiring, hulls up to a sloop |
| 2 | Jetty | Richer sites: home's timber, fibre, ore, coal, garden and shoal hold more, and so grow back more in a day |
| 3 | Harbour | A market. Traders call, and you buy and sell at home by a free port's rules. It deals in no salvage and no glow: those are still elsewhere (§5, D-069) |
| 4 | Port | A second workshop bench, so two jobs run at once |
| 5 | Great Port | A shipyard for the big hulls, and a third bench |

- Every level after the first also makes home's sites a little richer, so the modest start of §5 grows
  with the settlement.
- Home can add warehouses and collectors. It remains safe from raids and neglect. Harbour
  levels still govern benches, the market and the shipyard (amends D-065).
- **You can see it** (§12). Home is drawn at its level, and every building on an island you hold is
  drawn on that island.

## 9. Captains

- An island’s trade boat never joins the flotilla. Its crew knows the crossing, and
  nobody can attack it (H1, O2b, O7). This ends the temporary exception in D-145.
  Existing claims in every sea get their boat and a choice of link once. Keep any
  captains and ships already in the fleet. Hired captains draw pay between assignments.
- Anchor the flagship to claim. For an outpost in the Reasonable Sea, spend goods
  aboard first and draw the shortfall from shared stock.
- Start with a named flotilla based in the home region. Each ship records its last port
  of call. Track the player's progress separately from the flotilla, each hull, each
  captain and each named hand. Credit sea service and actual loads gathered to those
  involved. The first playtest uses thresholds of 20, 60, 120, 220 and 400 service XP.
- A deployed captain can run a repeating voyage from any owned local depot to a visited
  open market in the Reasonable Sea. Sell one good there, optionally buy another up to a coin limit per visit
  (initial suggestion 20), and bring the return cargo and unsold goods back. Reserve food.
  Load from shared stock at a connected depot. Stop if trade closes or ownership changes.
- Captains patrol a region, escort you, raid or sell at market. Select a ship to see its
  captain, port, passage and market orders, including during a diversion. The network
  replaces supply runs, chosen cargo between your islands, circuits and workshop deliveries.
  When an older game opens, put the cargo of those runs into shared stock. Resume any
  selling voyage, patrol, escort or raid interrupted by a workshop delivery. Otherwise
  leave the hauler idle. Keep selling voyages and all other orders.
- They have names, wages and habits. They can be sunk, bought off or promoted.
- **Passages** (D-136, D-137). Check a captain's ship against the crossings and depth
  on its route. Out of sight it follows the navigable arc, allowing for its pace at
  departure. The exemption belongs only to a claim’s boat on the trade network.

## 10. Rivals

- **Four powers with diplomacy.** The Bureau, Company and Attendants start in separate inner seas.
  The Unmoored start on the far rim. They expand, trade, fight each other and take weak
  holdings in unwritten seas. A power that loses its seat moves to its strongest
  remaining island. It falls when it loses its last one. Reading the handbook at
  Observation discharges the Attendants even if they still hold islands abroad (D-174).
  Taking Datum after grounding the fleet defeats the Bureau even if it still holds
  other islands (D-175).
  Labelling Going Concern takes the port and defeats the Company even if it still owns
  islands elsewhere. The Receiver can wait for the player's answer (G6, D-173).

- **The nobles** (D-172) patrol Much Obliged and send a herald before inheriting
  weak islands elsewhere. They leave the Reasonable Sea and the player’s claims
  alone. They fall when the player wins High Dudgeon, even if the choice about
  the snail waits. The hub still opens by the rule in §11.

- **In canon** (G6, P5, P6, H5), the Unmoored are seven warlords in the seven rim seas
  farthest from Arcadia. Loosi Fatwad holds The Bleeding Edge. The nobles under High Lord
  Ribbersheath take the fourth inner sea, Much Obliged. The Company's is Finders Keepers,
  the Attendants' is The Asylum and the Bureau's is The United. The four inner factions
  contend for the hub.
  Wear a faction down and take its home port to defeat it. Beating a warlord does not count.
- Each starts **Unaware** of the player. Making contact or meeting a power at its
  border establishes **Neutral** relations. **Peace** requires negotiation. Attacks can
  still start war. Preserve agreements when reopening a game (D-131).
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

The world and its characters are original. The four directions in §3 are the exception for
Pratchett's terms (G1).

## 11. Winning

- **[The way into the deep](docs/backlog/reaching-the-deep.md)** (D-178). Win any four
  warlords' blessings. The chart counts them. The fourth sends a pilot for the whole fleet.
  A frigate in command, laid up or with a captain brings all four to the fourth
  harbour. If Skathe sends her blessing by post, that's Last Call. The pilot stays
  through shipwrecks and takes no berth or pay. Without a pilot you lose a day beyond
  sight of the rim and come out off the shore you left, all hands and stores intact.
  The inner stops count as deep. Older games keep the way open wherever your ship
  or a captain's has been. A destination alone or news from afar doesn't count.
- **[The way into the inner seas](docs/backlog/breaking-in.md)** (D-179). Build a
  leviathan at level nine in a shipyard or take one in a fight. The first goes down
  the slip at the yard, or at home for a prize. The ship and engine sellers you bought
  from come unless you took their island by force and haven't won them round.
  You can skip the launch. It costs nothing.
- Settle every deep sea written so far. The chart lists what's left. Sail a leviathan
  into any one of the four lines, fight and hold full ahead. A smaller ship turns
  back unharmed. A beaten leviathan comes back holed and afloat. That side stays open
  to the fleet's ocean ships once through. Older voyages keep the sides they visited.
  Captains sail round closed sides to enter by the open side of their destination.
  Sail round inside or leave by any side. Breaking a line doesn't defeat the power.
- Controlling 12 of the 24 seas outside the hub unseals it (D-046).
- The hub is a final contest against whoever else is still standing, and against the machine.
- Winning gives you the planet. You can keep playing.
- **In canon** (G5a, O1–O6), settle a sea's conflict to finish it. Win over any four of the
  seven warlords by deal or battle to get their blessing and a pilot. Without one, ships
  will drift back to the rim. Settle all eight problems in the deep, in any order, to enter
  the inner seas. Defeat at least one inner faction to enter the hub and weaken the rest to
  explore it undisturbed. The first victory also opens colonisation and rule from the world view.
- **Target length** (L1) is 40 to 60 hours, over many sittings.

## 12. Look and sound

- Show whether the selected ship is fit for a crossing, will be battered or will be
  turned back. Give the outward ratings on the Ship page and log a refusal at sea.
  Show the level beside the price before a purchase. Anyone can talk to the seller.
- A **living nautical chart**: inked coastlines, contour lines, compass roses and annotations that
  move, with ancient technology showing through as light.

- Set names and reading in Alegreya, buttons, figures and labels in Alegreya Sans. Pack both
  with the game. Scale the six sizes with the player's settings. Keep the chart's lettering (D-155).
- Each sea colours the plate behind its name and the harbour's, and around a portrait. Use the
  Reasonable Sea's colours until a sea has its own. Keep the light paper and burnt edges (D-155).
- Group the level and flotilla, the nearby places and the compass at the left. Split them at
  large text sizes and on the whole chart. On a phone's width leave the middle clear for sailing.
  Omit unused fuel on a lone flagship. Keep the dash in a fleet (D-155).
  A new level waits until the conversation or claim is over before its card appears.

- Esc opens a full page of sailing controls, including speed, chart, zoom, ship,
  empire, powers and captains. Keep quick pause and menu access at sea. Group region,
  day and depth with the compass, heading and wind. The compass spins while an eldritch
  danger threatens the flagship. Preserve a readable bearing and a static warning
  for reduced motion (D-128).
- Show speed in knots and as a gauge beside the lower-left compass. Use bars alongside
  figures for stores and fuel. Hovering over a known island, site, vessel or weather system
  shows its details. Owned islands show quantities and limits on the card and a fullness mark
  on the map so a player can spot a collection trip without opening each port.
- Give the Reasonable Sea a hand-engraved chart. Leave space for bearings and soundings
  around a scaled sea serpent, a compass rose and curling waves. Show inhabited islands with hearth
  smoke, farms with windmills and extra stores with sheds. Update the harbour picture when
  the player builds, so a new windmill appears before they leave. The island survey shows local
  sites, shelf levels and which goods are being collected or waiting. Respect reduced motion
  and keep the whole-disc chart clear (D-108).
- Island contacts have illustrated cartoon portraits. The people of Greenwood and the other nineteen seas
  and stopovers have neutral ones (D-187, D-188), with a second where the story changes somebody.
- A big decision ends on a page with a picture of what came of it (T-P02 to T-P23).
  See the [missing portraits and backdrops](docs/PORTRAITS.md). The rest of the art is drawn in code.
- **Hills, not rings.** Contour lines follow a shape of the island's own: one or more peaks, ridges and
  a valley or two, close together where it is steep and wide apart where it is flat. Every fifth line
  is heavier, the summit has a spot height, the steep side is shaded with hachures, and the line
  itself wobbles and breaks as a hand-drawn one does. Until now they were shrunken copies of the
  coast (Evan, 2026-12-28: all four).
- **Boats worth looking at.** Each hull has its own outline and deck, and shows what drives it: sails
  set to the wind, a funnel and smoke, panels, and whatever a reactor looks like from above. Damage,
  cargo and guns show on the drawing.
- **Old paper.** Menus, cards and the HUD look like paper that has been at sea: singed at the edges,
  water-stained, foxed. It is made in code, and the words stay as easy to read as they are now.
- **Islands are illustrated.** Small inked drawings with a light wash of colour: trees where there is
  timber, reed beds, quarry cuts, garden rows, and whatever the region's theme calls for. A site's
  drawing appears once you know the site is there. Drawings come in as you zoom toward an island and
  thin out as you zoom away, so the whole disc stays readable.
- **Regions have themes.** The wash, the drawings and the common sites change from one region to the
  next. Working names, all for Evan's edit:

  | Working name | What you see | Common there |
  |---|---|---|
  | Pinewood | Dark conifers down to the waterline | Timber |
  | Reed marsh | Low, wet ground and standing water | Fibre, fish |
  | Bare rock | Grey stone, cuttings and scree | Ore |
  | Kept gardens | Terraces and hedges that somebody trims | Provisions |
  | Wreck shoals | Sandbars with the ribs of old hulls | Salvage, fish |
  | Lit ruins | Old machinery, half buried and still on | Glow |

  Lit ruins occur in hard seas, and in The Afterglow, four seas turnwise. Pinewood and gardens are most common in easy ones.
- **Settlements are drawn.** A landing is a hut and a plank. A great port is quays, sheds, a slip and
  a light. Each building on an island you hold has its own drawing, and so does one half built. The
  harbour screen opens with a larger picture of the same place, which changes with every level and
  building, so the player can see what they have made.
- Sound arrives in M9: synthesised or openly licensed, with sources recorded.
- Text lives in plain content files. Claude drafts it, Evan edits it.
- **Two voices** (D-066). Crew, captains, pirates and the ship's log speak in the Personal/Raw register
  of `VOICE.md`: profane, colloquial, and now and then suddenly literary. The swearing is in full, where
  it earns its place, and never a slur. Officials, the Bureau's notices and the machine stay deadpan.
  The joke is the two meeting.
- **The working parts stay plain.** Buttons, keys and menu titles are neutral. A warning the player has
  to act on says the fact first, and any remark comes after it. One exception per sea is the
  [big choice](docs/backlog/burn-it-down.md) (D-156). Its words fit the occasion. It can work,
  be refused or cost the player a ship and a wash ashore. It pulses gently unless motion is off.
  The offer usually comes once, even if passed over. Ordinary answers stay open until settlement.
- **The literature is the disc's own.** When the crude voice reaches for a poet, a song or a saying, it
  is one from this world, made up and kept in one list so the same names come round again. Nothing is
  quoted from ours (§10).
- **Places have two names.** The chart prints the official one, stiff as ever. The log, the crew and the
  captains call the same island or region something cruder, and the player learns both. Ships, captains
  and pirates are simply called what they are called.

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
  In the Reasonable Sea it checks home supplies before fetching another load for an
  outpost. It links each claim before choosing where to sail and feeds the network at
  the nearest reachable depot on it.
  The first voyage test sails a new cutter and an older save's steam skiff to each neighbouring rim sea and
  back, using ordinary orders on the frozen planet with weather and events running.
- **Saves** live in the browser, are versioned, and can be exported to a file and imported.
  Character names label slots and exports. The new disc starts at format 23. Refuse older
  saves with a plain explanation and leave them in place for the stable copy. Format 24
  remembers the pilot's bearing round an island (D-136). On opening a version 23 save the
  pilot chooses afresh. Each later change to saved state still requires a migration.
- **Versions** follow semver (D-119, amends D-077). Keep 0.12.0 as the package
  baseline. Count new commits on the development branch as patches. A merged PR
  on main advances the minor and resets the patch to zero. The first such PR is
  0.13.0. Only passing merges receive release tags. Keep the build number on
  the title screen, in the menu and in saved games. The save format number
  changes separately when the data shape changes.
- **Test games** (D-080, D-174, D-175) let you try a thing without first playing for the
  hours it takes to earn it. A test game is an ordinary game that carries a mark,
  set when it is begun and never changed afterwards. Its coin and the stores at home are topped up after every
  order and as the days pass, to amounts kept in `src/content/test-games.ts`; regular purchases and building
  take no goods. The crew doesn't eat and whatever a story sends the player to fetch counts
  as fetched, though each errand can still be run to see its scene. In Kopekiya the player still
  fishes up SHOES and makes the stops for Odarka. In Not Amused the player still takes
  Pip past the last buoy and finds the sheep a home. Start Much Obliged in a leviathan.
  At Forty Kings the Lady still wants Zoya’s resume. Making amends in Ur-Gamesh
  still costs the hand, the skiff or all provisions aboard. A test begun there can go straight to
  Arcadia from the menu. Both letters come on leaving the sea. Other rules still apply, including the days a
  thing takes, the queue's room and its benches, the player's level, the room in a hold and on an
  island's shelves, fights, wear and the rim. Experience is earned as usual, and the menu of a test
  game has one more button, which raises the player a level at a time, so the queue and recipes of
  any level are a few presses away. The test game is kept under a browser key of its own, apart from
  the five places, so it can't overwrite a real game or be overwritten by one, and a save opens
  only as the kind of game it is. A file saved from a test game is a record: its name and its
  contents say what it is, and nothing opens it. The title page offers test games when the page
  runs from the dev server or has `?test` on its address, and shows nothing of them otherwise: one
  to begin, to carry on with, or to delete, asked twice. **Begin in another sea**
  offers the eleven other rim seas in distance order, then all eight deep seas with a frigate,
  four blessings and Hod (D-178), then all four inner seas with the pilot, a leviathan
  and that side open (D-179), and the two written stopovers (D-176, D-177). While one is
  played, a label at the top edge of the window says
  "Test game" over every screen: the sea, a fight, a page
  and the menu.
- No accounts, game backend, database, tracking or API keys.
- Run two independent local copies for playtesting. Dev reloads on edits. The stable copy
  follows the latest passing merged PR. CI checks the exact merge on main and tags it
  after both the unit and interface jobs pass. A direct push cannot issue a release.
  Show the semantic version beside **Dev** or **Stable**
  on the start screen. Share one browser library across both builds. Bring over supported
  dev saves only into free places and keep the originals. Only the latest playing tab
  saves to a given place. Warn before stable takes over a dev save. Pause unsupported
  harvesting, pursuit and market orders in stable. Resume them in dev unless replaced.
  Finish any remote hail on handoff. Load the game once the library is ready.
  The local stable server checks origin once a minute. Stage releases separately from
  development. If fetching, checking dependencies or building fails, keep the current
  game playable. Open tabs keep their assets until refreshed. Ordinary build and test
  runs leave the pinned copy intact.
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
| Map | Generated from a seed, with set pieces. *Reversed by Evan on 2026-12-28: one planet for now (§17)* | One handmade planet; fully generated |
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

## 15. Interview log after the M1 playtest, 2026-12-26 (all chosen by Evan)

| Topic | Decision | Alternatives turned down |
|---|---|---|
| Sailing feel | Too slow or empty; wind must matter: fastest from behind, impossible into it (Evan's words) | Good as it was |
| Pointing into the wind | Stall, then row the bow out | Blown backwards; oars in any direction |
| No-sail zone | 45° each side | 30°; 60° |
| Pace | Boat 40% faster and the disc scaled to match, with more islands | Fuller sea only; faster only |
| Tone | Stranger: a mix, mild at the centre and strange at the rim | More of the same; plainer |
| Order of work | M2 next | Polish sailing; bring fights forward |
| Gathering | Push your luck | Route planning only; weather |
| When luck runs out | Strange trades, each a cost and a gift, lasting until dealt with | Losing goods; losing the ship; bargains you can refuse |
| Provisions | Yes, gently | Harsh; none |
| Discovery | Rough chart, blank detail | Nothing but home; islands known |
| First weapon | After about 30 minutes; muskets, with boarding and commandeering; deck guns wait for a bigger boat (Evan's words) | A choice of three; a deck gun; something recovered |
| Cargo | Heavier is slower | Only a limit |
| Crafting | Takes game days | Instant; refining only |
| Boat classes | Real names with odd notes | Strange names; both |
| Damage | Described in words, plus a small bar | Words only; numbers |
| Running aground | Damage by speed, can sink | Never sinks; one hit sinks |
| Commandeering | Anything you can beat | Same size or one up; same size only |
| Crew | A headcount until M5. Evan reopened it on 2027-01-01: one named character, the cook, from the start ([People remember](docs/backlog/people-remember.md)) | Named from the start; one named mate |

## 16. Interview log, 2026-12-27 (all chosen by Evan)

Evan asked for these while M8 was being built: a map that zooms, more to gather, a home island you
need not leave to get started, illustrated islands, themed regions and a harbour that visibly grows.
Later the same day he asked for the game's words to be in the crude, colloquial side of his own voice.

| Topic | Decision | Alternatives turned down |
|---|---|---|
| Zoom | One continuous zoom from the deck to the whole disc, with dragging to look around | Zoom on the whole-disc chart only; buttons and a wider range only |
| Resources | More sites, same goods: one to four an island | New raw goods; one deeper site an island |
| Home island | Has the basics: "They only need to leave their island when they need to expand" (Evan's words) | The basics on the nearest islands, as before |
| Home's sites | Safe but modest | Safe and generous; same as everywhere |
| Region themes | About six, deciding look and common sites | Look only; one theme a ring |
| Illustrations | Drawn in code, ink and colour wash | Ink only; image files |
| Harbour | Levels at home, buildings drawn everywhere | Levels on every holding; pictures only |
| Where it shows | On the chart and in the harbour screen | Chart only; harbour screen only |
| What levels bring | Richer home sites, a market at home, more workshop benches, a shipyard at home | None of the four offered was turned down |
| Voice of the game's words | Personal/Raw, as `VOICE.md` has it | A plainer raw voice with no literary turns; something else |
| Who talks that way | Crude people, stiff officials | A crude narrator only; crude throughout, with the straight face dropped |
| Language | Full profanity, no slurs | Mild; crude without swearing |
| Literary references | "Made up literary references from natives of the world" (Evan's words) | Literary turns with no names; real references; none |
| Buttons, keys, warnings | Plain and clean | Crude too; stiff, like an official form |
| Words already written | One sample first, then the rest | Everything at once; new text only |
| Where the voice applies | Game text and names | Project documents; commits and pull requests |
| Names | An official name on the chart, plus what the crew calls the place; crude names outright for ships, captains and pirates | Crude names printed on the chart; crude names for people and ships only |

## 17. Interview log, 2026-12-28 (all chosen by Evan)

Evan asked for these after playing on 2026-12-28. The words **world** and **local**
for the two ends of the zoom (§4) date from the same day.

| Topic | Decision | Alternatives turned down |
|---|---|---|
| Planets | One, the same for everybody, "because we're going to work on building a story as we go" (Evan's words). Reverses §14's "generated from a seed" | Many, from a seed |
| How it is made | One of the generator's planets, picked by Evan from six and frozen | Drawn by hand from the start; a seed Evan names |
| Luck | Same map, different luck in each new game | Identical every time |
| Kinds of boat | Sail, steam and solar to start with; diesel and nuclear later | (Evan's list) |
| Power and hulls | Power is fitted to any of the six hulls | Separate lines of boats; power by size |
| Diesel and nuclear | Earned: oil for diesel, a relic or hub part for nuclear | For sale from the start; taken from the other powers first |
| Steam's fuel | Coal, with timber as a poor stand-in | Timber only; coal only |
| Solar after dark | A battery | Stops when the light goes; night doesn't count |
| Weather | Cloud and storms of several strengths, seen coming; anchoring weathers them | (Evan's own) |
| Engines in a storm | Slower and thirstier; only the strongest hurt the hull | Unaffected below the strongest; the same risk as sail |
| Waiting it out | The clock skips ahead and stops if something happens | The 4× speed alone; a jump to the end |
| Deep ocean | A boat too small takes on water and must turn back | A wall; a crew that refuses |
| Depths | Bands by hull: shallows, between clusters, open ocean | One line; the region borders |
| Experience | Both: a level of your own, and one for each ship's crew | Yours alone; ships' alone |
| What levels open | Bigger hulls, better power, small perks, more captains and islands | None of the four offered was turned down |
| Contours | Real hills, index lines and heights, shading, a less mechanical line | None of the four offered was turned down |
| Versions | Semver; `main` is 0.10.0 today | 0.11.0, counting M0; 0.9.0, with side tracks as patches |
| Trailer | About a minute, made now from today's build, silent | Wait for the new look; both |
| Workshop | Recipes on the left under tabs, one queue on the right, stores on top; boats and home's improvements are tabs; crew keeps its own page | (Evan's own layout) |
| What the queue's level is | The player's own, built now | Home's harbour level as a stand-in; a fixed size |
| One line or several | One queue, one thing at a time | One list with three kinds of work at once; a queue for each tab |
| Paying for the queue | When queued; all of it back for an item taken off before it starts | No taking off; paying as each item starts |
| Stores in the workshop | The whole panel, and the Stores page goes | A summary strip; a strip that opens |
| Test games | Carried over from the earlier, unmerged queue work | Left behind; dropped |

Asked for without a choice to make: a pass over the game's words so that every card can be followed,
old-paper texture on menus and the HUD, boats that are more interesting to look at, a key that stores
the whole hold, and an answer to why the sea judders under sail (§13's cached chart is the suspect).

Not yet asked, and to be settled as each is built: the levels' numbers; what coal and oil sites look
like and where they lie; whether the other powers get engines; what the story is.
