# T-N03 and T-N04 · A survey of the new disc

Names and sea-to-sea times follow the planet as frozen for D-139.
The stopover survey below uses the current chart.

Of 64 candidates, 14 met every limit. **Brim Proper** scored highest (64).
Its narrowest gap from home measures 15,416 units, and the narrowest anywhere
measures 8,983. The limits are 10,000 and 8,000 respectively. A bare sloop can
reach two rim seas each way. A diesel brig with strakes can reach all eleven. The name on the chart stays Brim Adjacent Again.

The second freeze keeps Arcadia's sea whole. The seven smaller landmarks,
two continents and the bench each have a sea to themselves. None stands
in the deep. The same two rules held on 300 generated planets.

## Sailing times

**32 of 36** outward medians fall between 180 and 300 seconds. The other
four are within the agreed 15 seconds. Strait of Borrowed Weather to The Long
Pause takes 178.2 seconds, Thursday Water to The Damp Quarter 173.0 and It Knows the Way to Gulf of Second Opinions 172.2. From the Reasonable Sea to the Strait of Borrowed Weather takes 165.0.
The four hub routes are for information only. With the following wind, the
two outward cutter medians fell from 244.1 and 301.7 to 210.7 and 220.0 seconds.

Run `pnpm planets 64 3` for the shortlist and `node scripts/crossings.mjs` for
the frozen planet. To survey a generated planet, pass its name to the script.
The table gives game seconds. P90 is the 37th time in order, where the slowest
tenth begins. A loss or a crossing still unfinished after 30 minutes counts
as infinite, so it stays in the sample.

The pilot starts on the shelf edge facing the next sea and stops on first entering
its shelf. Each pair comes from the planet survey's neighbour test, sailing toward
the higher difficulty. There are 41 starts spread evenly over 23 game days,
a little over two swings of the prevailing wind. The pilot steers every six ticks
for the centre of the next sea. It looks six seconds ahead, current included,
and keeps at least 2,688 units from the edge on a crossing. Ships
have their minimum crew, starting supplies and full repair. Wind and current
act normally. The measure leaves out storms, encounters and wear.
The rim ships match their crossing. At 1 and 2 they sail bare, at 3 and 4
with iron strakes. At 5 and 6 the brig keeps its strakes and runs under
steam and diesel respectively, with fuel throughout. Those times are
independent of the wind. A bare sailing brig took 334.5 seconds from
What the Tide Kept to The Audible Edge. A diesel brig without strakes
took 164.1 from The Patient Water to The Unlit Engine.

| From | To | Ship | Median | P90 |
| --- | --- | --- | ---: | ---: |
| The Reasonable Sea | Sea of Final Notices | cutter | 210.7 | 386.4 |
| Sea of Final Notices | What the Tide Kept | sloop | 256.6 | 508.8 |
| What the Tide Kept | The Audible Edge | sloop | 298.1 | 471.1 |
| The Audible Edge | The Patient Water | brig | 287.5 | 458.9 |
| The Patient Water | The Unlit Engine | brig | 203.5 | 203.5 |
| The Long Downward | The Place It Breathes Out | brig | 180.1 | 180.1 |
| The Unlit Engine | The Place It Breathes Out | brig | 180.6 | 180.6 |
| Where It Goes | The Long Downward | brig | 224.4 | 224.4 |
| It Knows the Way | Where It Goes | brig | 282.1 | 459.3 |
| Nobody's Turn | It Knows the Way | sloop | 224.3 | 389.8 |
| The Last Dry Thought | Nobody's Turn | sloop | 228.7 | 444.8 |
| The Reasonable Sea | The Last Dry Thought | cutter | 220.0 | 344.3 |
| What the Tide Kept | Thursday Water | frigate | 232.0 | 374.2 |
| Sea of Final Notices | Thursday Water | frigate | 282.0 | 495.0 |
| The Patient Water | The Unminuted Deep | frigate | 255.0 | 588.0 |
| The Audible Edge | The Unminuted Deep | frigate | 213.6 | 357.9 |
| The Unlit Engine | Sound of Someone Else | frigate | 246.1 | 599.5 |
| The Patient Water | Sound of Someone Else | frigate | 222.0 | 381.6 |
| The Long Downward | The Leaning Sea | frigate | 278.3 | 997.3 |
| The Place It Breathes Out | The Leaning Sea | frigate | 226.5 | 544.8 |
| Where It Goes | Waters Previously Mentioned | frigate | 208.8 | 613.9 |
| The Long Downward | Waters Previously Mentioned | frigate | 268.9 | 839.0 |
| Nobody's Turn | Gulf of Second Opinions | frigate | 258.9 | 463.0 |
| It Knows the Way | Gulf of Second Opinions | frigate | 172.2 | 556.4 |
| The Last Dry Thought | Bay of Accepted Losses | frigate | 220.9 | 398.8 |
| Nobody's Turn | Bay of Accepted Losses | frigate | 268.5 | 607.6 |
| The Reasonable Sea | Strait of Borrowed Weather | frigate | 165.0 | 294.2 |
| Sea of Final Notices | Strait of Borrowed Weather | frigate | 281.4 | 465.5 |
| The Unminuted Deep | The Damp Quarter | frigate | 241.2 | 386.6 |
| Thursday Water | The Damp Quarter | frigate | 173.0 | 371.6 |
| The Leaning Sea | Lower Paperwork | frigate | 221.5 | 653.3 |
| Sound of Someone Else | Lower Paperwork | frigate | 275.7 | 445.1 |
| Gulf of Second Opinions | Sea of Adequate Tranquility | frigate | 192.5 | 399.4 |
| Waters Previously Mentioned | Sea of Adequate Tranquility | frigate | 188.4 | 604.9 |
| Strait of Borrowed Weather | The Long Pause | frigate | 178.2 | 341.4 |
| Bay of Accepted Losses | The Long Pause | frigate | 192.7 | 408.7 |
| The Long Pause | The Middle of Things | leviathan | 150.5 | 304.7 |
| Sea of Adequate Tranquility | The Middle of Things | leviathan | 139.8 | 451.5 |
| Lower Paperwork | The Middle of Things | leviathan | 197.5 | 571.1 |
| The Damp Quarter | The Middle of Things | leviathan | 184.9 | 376.4 |

## Stopovers (D-154)

Run `node scripts/stopovers.mjs` for the two medians in game seconds.
Each leg starts at rest on the departing shelf edge and ends on reaching
the next shelf. Use the same 41 departures and fair weather as above for
each leg. Time in harbour and sailing within the stop’s shallows are excluded.
Both legs use the same ship. The sloop sails bare, the brig has strakes
and adds steam at five and diesel at six. The leviathan sails bare.
The first seven routes lead away from Arcadia. The last four run turnwise.

| From | Stop | To | Ship | To stop | From stop |
| --- | --- | --- | --- | ---: | ---: |
| Ur-Gamesh | The Hollow Hill | Nobody's Turn | sloop | 107.5 | 102.2 |
| It Knows the Way | The Forgiving Engine | Where It Goes | brig | 125.7 | 121.2 |
| Where It Goes | The Expected Hill | The Long Downward | brig | 103.5 | 101.7 |
| The Long Downward | The Buried Engine | The Place It Breathes Out | brig | 82.4 | 79.2 |
| Sea of Final Notices | The Inverted Engine | What the Tide Kept | sloop | 113.4 | 98.4 |
| The Audible Edge | The Smiling Ear | The Patient Water | brig | 127.3 | 117.8 |
| The Patient Water | The Buried Hand | The Unlit Engine | brig | 95.2 | 89.1 |
| The Long Pause | Upper Folly | Sea of Adequate Tranquility | leviathan | 88.9 | 82.8 |
| Sea of Adequate Tranquility | Old Shin | Lower Paperwork | leviathan | 92.6 | 86.1 |
| Lower Paperwork | Provisional Elbow | The Damp Quarter | leviathan | 101.4 | 103.7 |
| The Damp Quarter | Alleged Mutton | The Long Pause | leviathan | 116.2 | 111.7 |

## Rim passages both ways (T-N03 baseline, before roughness and the following wind)

With eight departures on each of the 24 directed passages, both hulls finished
all 192 shelf crossings apiece. A second check went from island to island.
All 384 voyages finished and none came within 1,600 units of the edge.
These times are in minutes and include the sail across the shelves.

| Ship | Outward median | Outward P90 | Homeward median | Homeward P90 |
| --- | ---: | ---: | ---: | ---: |
| Sloop | 5.3 | 9.0 | 5.6 | 11.7 |
| Frigate | 5.8 | 9.3 | 6.1 | 12.7 |

## Damaged sloops and shore berths (T-N03 baseline)

With minimum hands and 60 ore aboard, sail between the first islands of
neighbouring rim seas in both directions. Start at 0 and 2,770 game seconds.
Allow two game hours to come within 300 units of the island's reach.

| Rig | Hull | Speed share | Arrived | Over the edge | Still sailing |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 60 | 60 | 0.39 | 48 | 0 | 0 |
| 40 | 40 | 0.32 | 48 | 0 | 0 |
| 20 | 30 | 0.20 | 38 | 8 | 2 |

The pilot allows a day's drift if the wind turns, counting on a fifth of
the best speed in this wind or the best speed inland, whichever is less.
It drops a course if the ship cannot beat the pull at the projected end.
At 0.20, all eight losses had stretches of 304 to 524 consecutive seconds
when even the best heading lost ground to the downhill current, before
the extra pull of the fall began. A day lasts 240 seconds. Six losses
were on passages to or from The Place It Breathes Out and two were from
The Patient Water to The Unlit Engine. Both unfinished voyages were
from The Long Downward to Where It Goes.

Within 800 units of a destination at least 2,016 units from the edge, the pilot can tack
as close as 2,016 units from the edge if it can still get back. All 360
approaches finished within ten game minutes. On each of Brim Proper,
`a1` and `a2`, take the 40 outermost berths across sloops and frigates,
starting at 200, 1,500 and 3,100 seconds. Come within 90 units of the
seaward mooring at a port or within 190 of a site.

## Distances

Rim neighbours are about 24,000 units apart, up from about 8,200. Most ranges
between seas triple. A power needs to reach the next sea from an island it
already holds. Its reach covers the 24,070 units between centres plus about
900 for a start or finish away from the centre. Hearsay, hiring and passenger
deliveries allow nearly 4,000 units beyond the next centre. Rivalries, tribute
and local news depend on how close the two parties are within those waters.

| Measure | Before | Now |
| --- | ---: | ---: |
| Disc radius | 16,800 | 51,500 |
| Rim centres | 13,104 nominal | 46,500, with The Patient Water at 43,100 |
| Middle, now deep, centres | 9,072 nominal | 28,750 |
| Inner centres | 4,704 nominal | 12,450 |
| Ocean boundary from hub | 55–68% of radius, one line | 20,600 and 37,625 |
| Shelf fallback on a cleared map | 6,000 | 18,000 |
| Power separation from home | 6,500 | 19,500 |
| Power reach | 5,500 | 25,000 |
| Rivalry proximity | 3,200 | 9,600 |
| Tribute demand proximity | 5,500 | 16,500 |
| War news at a port | 1,800 | 5,400 |
| Power news within earshot | 3,200 | 9,600 |
| Trader hearsay | 7,000 | 28,000 |
| Ports checked for crew or captains | 7,500 | 28,000 |
| Passenger delivery | 3,000–8,000 | 9,000–28,000 |
| Engine delivery | 4,000–10,000 | 12,000–30,000 |
| Planet search grid spacing | 400 | 1,000 |
| Minimum home gap | 1,250 | 10,000 |
| Minimum gap anywhere | 1,100 | 8,000 |
| Empty water scoring range | 2,800–2,000 | 13,500–11,000 |
| Hub gap scoring range | 1,640–1,920 | 42,000–46,000 |
| Nearest power scoring range | 6,500–8,000 | 30,000–47,000 |
| Wide wind wave, spatial scale | 7,300 | 17,300 |

The next table converts old positions measured from the hub into clearances
from the edge. The fall uses the old 16,800-unit scale and exponent 12. Its
strength tapers to zero between 1,600 and 2,600 units inland. The underlying
current starts at the Reasonable Sea and reaches 14 units per second opposite it.

| Measure | Before, share of old radius | Now, units from edge |
| --- | ---: | ---: |
| Land, story places, battle and escort limits | 0.88 | 2,016 |
| Traffic destinations and ordinary bot trips | 0.78 | 3,696 |
| Faster bot trips | 0.82 | 3,024 |
| Duel positions | 0.85 | 2,520 |
| Survey of empty water, edge lesson and events at the fall | 0.80 | 3,360 |
| Pilot on passage, before allowing for drift, and campaign turn back | 0.84 | 2,688 |
| Bot checks for a lull | 1.02 times distance out | 336 farther out |
| Distant boats and fleet appearances | 0.90 | 1,680 |
| Visible boats | 0.97 | 504 |
| Hush | 0.44–0.74 | 7,392 from hub, 4,368 from edge |
| Hazards and relics | 0.41–0.88 | 6,888 from hub, 2,016 from edge |

Local distances stay in world units. Island and site sight stay at 1,500 and
750, boat and fleet sight at 2,000, boat appearances at 2,100–5,200, and
boat disappearance by distance at 7,500. Storm radii stay at 700–1,600 and
cloud radii at 700–1,800. Landing and site reach stay at 190. Berths retain
50 units off the coast, a 3,000-unit look ahead and 750 units of clear water.
The angular search step shrinks from 0.03 to 0.009 radians to find narrow
gaps on the fixed coast. Island sizes, channels, hazard radii, battle and
formation distances, and rates per mile stay as they were.
