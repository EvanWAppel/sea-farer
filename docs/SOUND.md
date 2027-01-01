# Sound

**Sources: none.** Every sound and every note in Sea Farer is made in the player's browser, as it is
heard, from plain oscillators and random noise (Web Audio). There are no recordings, samples,
libraries or borrowed tunes, nothing is downloaded, and all of it is this project's own. That is the
whole of the record PRD §12 asks for.

**Nobody has listened to it yet.** It was set by measuring: loudness, peaks, length and pitch. Whether
it is any good is for a person to say.

## Where things are

| | |
|---|---|
| What each sound is made of, how loud, how many at once | `src/content/sounds.ts` |
| Instruments, scales and moods of the music | `src/content/music.ts` |
| Which happening makes which sound | `src/app/sounds.ts` |
| The players themselves | `src/sound/` |
| Volumes and mute | `src/app/settings.ts`, `src/ui/settings/Sound.tsx`, `src/ui/useSound.tsx` |
| Measuring | `node scripts/sound.mjs`, `e2e/sound.spec.ts` |

## Rules it keeps

- Nothing exists until the player has pressed something, and nothing at all while sound is off (**J**
  anywhere in a game, or Settings). It stops while the page is hidden.
- Every sound goes with something that is on the page anyway. News held back until a fight is over is
  heard when it is shown.
- At most three sounds for things that happen together, ten sounds and eight notes at once. When there
  are more, what matters less makes way.
- Everything goes through one end: rumble out, a compressor, and a ceiling of 70% of full scale that
  nothing gets past.
- No sound loses more than 10 dB on small loudspeakers, so low ones have something higher in them.
- No two are quite the same. Pitch, loudness and timing each give a little.
- With no sound in the browser, the game says so once in the console and goes on.

## The sea

Noise or a few low tones that never stop, filtered, coming and going by two slow waves that don't
agree. Louder and brighter with whatever each stands for, and down to about a third while time stands
still.

| | Made of | Goes by |
|---|---|---|
| `sea` | dark noise, low | wind; less at anchor, least in port |
| `hull` | noise, middling | the ship's speed |
| `wind` | noise through a narrow gap, rising | wind and sail |
| `quay` | noise, slapping | at anchor, and more in port |
| `rim` | very dark noise | how fast the water is leaving |
| `wave` | bright noise | how near a standing wave is |
| `light` | three tones, almost in tune | how near an old light is, and where its beam points |
| `engine` | three very low tones | how near a tide engine is, and which way it works |

## What happens

"Tone" is a plain oscillator, "noise" is random. An arrow is a pitch that slides.

| Sound | Made of | Heard for |
|---|---|---|
| `sail-up`, `sail-down` | noise sweeping up, or down and two knocks | more or less sail |
| `anchor-down`, `anchor-up` | clicks of chain, then a splash; or slower clicks and water | the anchor, and one dragging |
| `aground`, `bump` | a low thud with grinding and groaning wood; or the thud alone | hitting land, hard or not |
| `creak`, `lap` | a wavering low tone through a narrow gap; two slaps of noise | the ship by itself, now and then |
| `work-timber` | a knock and a snap | felling trees |
| `work-fibre` | two bright swishes | cutting reeds |
| `work-ore` | a high ping and a crunch | breaking rock |
| `work-garden` | two soft scoops of dark noise | digging |
| `work-fish` | a splash and a drip | fishing |
| `work-wreck` | a groan and a knock | prising a wreck apart |
| `work-glow` | two pure tones sliding up | lifting lit water |
| `work-bitumen` | a spade coming unstuck with a low pop | digging bitumen |
| `work-coal` | a dull thump and a rattle down a chute | digging coal |
| `work-oil` | three low glugs | filling up with oil |
| `goods` | a low thud | anything loaded or put ashore |
| `coin` | a few high pings | coin coming in, or being spent |
| `hammer` | three taps | patching, mending, the workshop starting |
| `done`, `launched` | two rising notes; the same after a rush of water | something finished; a ship ready |
| `level` | three rising notes, as soft as a notice | a new level |
| `find` | three high notes | a rare find, a gadget |
| `notice` | one soft note | an ordinary notice |
| `alarm` | three harsh chords, a tritone | an alarming one |
| `refused` | two dull knocks | an order that can't be carried out |
| `region` | two slow notes, a fifth | a new region |
| `noticed`, `uneasy` | two tones too close together; the same, louder, rough and lower | a site that minds |
| `trade` | tones sliding apart over a low one | a strange trade |
| `meeting` | a ship's bell, twice | somebody alongside |
| `talk` | a mutter | news and gossip |
| `envoy` | three stiff notes, reedy | an envoy, or an offer |
| `agreed`, `war` | a stamp and a chord; three drums under a sour chord | terms |
| `card`, `card-told` | a page turning and two notes, or one | a card, and what came of it |
| `claimed` | a stake driven in, three rising notes | an island claimed |
| `island-lost` | three falling notes | an island lost |
| `region-won`, `region-lost` | four rising notes over a low one; four falling | control of a region |
| `raid-coming`, `raid` | a low horn, twice; drums and crackle | raiders on the way, and landing |
| `battle` | three drums | a fight beginning |
| `way` | a wash of water | a ship moving in a fight |
| `musket`, `guns`, `chaser` | three cracks; two long low booms; one sharper | firing |
| `hit-hull`, `hit-rig`, `hit-crew`, `miss` | splintering; tearing; dull blows; a splash | where it lands, a moment later |
| `boarding` | feet, metal and a rush | boarding |
| `brace` | two knocks and a creak | bracing |
| `struck`, `beaten` | a sail coming down, then three rising or falling notes | they give up, or you do |
| `sinking` | a long dark rush, groaning, bubbles | any ship going down, or over the edge |
| `fled` | a rush going away | a ship getting away |
| `toll` | one deep bell | somebody with a name lost |
| `machine`, `machine-done`, `machine-push`, `machine-stops` | a buzz and ticking; rising to two notes; falling; running down | old machinery, and the one in the middle |
| `hub-opens`, `hub-asks`, `won` | a deep tone rising; three questioning notes; five notes building | the middle |
| `follower`, `follower-eats`, `follower-likes` | a low call; a gulp; two rising calls | the follower |
| `hush`, `visitor` | wind dying away; two slow rising tones | the hush; the island that isn't |
| `wave`, `scorch`, `tide` | a wave breaking; a hiss; a deep throb | a hazard seen, or doing harm |

## The music

Composed as it goes, a phrase at a time, from chance: a short walk up and down a scale, mostly by
small steps, that tends to end where it could have begun. Then a rest, usually longer than the phrase.

- **Instruments:** a reed (two rough tones and some breath), a plucked string (a rough tone whose
  brightness dies first), a bell (four tones that don't quite belong together) and a low drone.
- **Scale by difficulty:** five open notes at home and in the easy seas, seven sadder ones in the middling
  seas, five with a half step in them in the hard ones, and even steps with no home at the hub.
- **Pace by what is going on:** day; night, slower and mostly bells; danger (the edge, a holed hull,
  somebody chasing), lower and closer together, with a drone; and a fight, quick and plucked.
- When that changes, what was playing fades over a few seconds and the next phrase is of the new kind.

## Changing it

Edit the two content files. Then, from the project's folder:

- `node scripts/sound.mjs gains coin` finds the `gain` that makes a sound as loud as the others of its
  rank. Copy it in.
- `node scripts/sound.mjs` prints how loud, long and bright everything comes out, and what is left of
  it on a laptop's loudspeakers, which have little to say below 200 Hz. A name after it prints only
  those that start so.
- `node scripts/sound.mjs pictures shots coin music:day` draws them.
- `node scripts/sound.mjs cost` measures the main thread's time for it.
