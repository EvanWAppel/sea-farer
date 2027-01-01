# Ur-Gamesh goods and dangers

Copy for Evan to edit. Braces stand for numbers and directions supplied in play.

## Ashore

`src/content/ur-goods.ts`

| Button | What the player reads |
| --- | --- |
| Buy bitumen | The priests sell it by the slab. Burns as long as coal. |
| Tar this hull | Adds one to crossing fitness. Iron strakes give the same point. |
| Fit a steam engine | “Hear that? That’s my copper. What? I SAID THAT’S MY COPPER.” Burns coal, bitumen or timber. |
| Buy a sailing sloop | Carries {hold}. Take command here. Temmet makes up the crew and sends your old ship home with anything that won’t fit. |

- Bitumen aboard {amount} · {coin} coin
- {price} coin
- Dig bitumen at the pit marked on the chart.
- Tarred hull
- You’re in command of the {name}. Your old ship is on her way home.

## At the pit

`src/content/goods.ts` and `src/content/sites.ts` call the good **Bitumen** and the site **Bitumen pit**.

| When | Crew |
| --- | --- |
| Quiet | Black stuff under the ashes. Comes up in great sticky slabs. |
| Noticed | Pulled a sandal out. Little buckle still done up. |
| Uneasy | Something down there’s got the other end of the fucking shovel. |
| Closed | The pit’s sealed over. The shovel’s still in it. |

## Ship and workshop

| File under `src/content` | Words |
| --- | --- |
| text.ts | Any wind will do. Burns coal, bitumen or timber. |
| drives.ts | The same speed whichever way the wind blows. Burns coal, bitumen or timber, which goes half as far. |
| lessons.ts | That’s how long you’ve got at full speed. You can gather fuel along the shore, buy coal in any port or oil in a few distant ones. A steamer fills the fuel hold first, then the cargo hold, and burns coal, then bitumen, then timber, which only takes you half as far. |
| crossings.ts | the first set raises crossing fitness by one unless the hull is tarred |

The fuel hold uses the goods’ own names. Coal {amount} · Bitumen {amount} · Timber {amount}.

## Dust storm

`src/content/ur-dangers.ts`

- Dust storm coming from the {direction}. Furl your sails or clay will slow you down. Engines are fine.
- Dust storm passing to the {direction}.
- Dust storm overhead. Clay slows a boat under sail. Keep sails furled. Engines are fine.
- Clay on the sails. We’re slow. Anchor for five seconds and we’ll scrape the shit off.
- Scraping clay off the sails.
- Scraped the sails clean. Made a small brick.

## Gatherer

`src/content/ur-dangers.ts`

The priests have sent it out to catch travellers for the sacrifices.

> Evening! Lovely ship! Anybody aboard religious? Anybody want to be?

The hail comes from the backlog. The toll, fight and defeat use the existing lines.
