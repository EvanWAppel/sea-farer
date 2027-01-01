import type { Session } from "../app/session";
import { wordsFor } from "../app/words";
import { RICH_WORDS } from "../content/edge-words";
import { GOODS } from "../content/goods";
import { SAFE_HARVEST } from "../content/harvest";
import { SITE_KINDS } from "../content/sites";
import { HUD, SITE } from "../content/text";
import { firstLanding } from "../sim/claiming";
import { isRich, moodOf, safeHarvest, siteInReach } from "../sim/sites";
import { Bar } from "./Condition";
import { Key } from "./keys";
import { paper } from "./paper";

/** A place to work, how much is left, and how it is taking it. */
export function SiteCard({ session }: { session: Session }) {
  const { game } = session;
  const site = siteInReach(game);
  if (!site) return null;
  const words = SITE_KINDS[site.kind];
  const safe = safeHarvest(game, site);
  const mood = moodOf(site, game);
  const shut = site.shutUntil !== null;
  const says = shut ? words.closed : [words.quiet, words.noticed, words.uneasy][mood];
  const working = game.work?.site === site.id;

  return (
    <section
      class="card site"
      style={paper(site.kind)}
      aria-label={words.name}
      data-mood={shut ? 0 : mood}
    >
      <h2 data-testid="site">{words.name}</h2>
      <p>{says}</p>
      {!shut && mood === 0 && isRich(site) && <p data-testid="rich">{RICH_WORDS}</p>}
      {!shut && (
        <>
          <dl>
            <dt>{GOODS[words.good].name}</dt>
            <dd>
              {site.stock < 1 ? SITE.bare : wordsFor(site.stock / site.max, SITE.left)}
              <Bar share={site.stock / site.max} />
            </dd>
            <dt>{safe ? SAFE_HARVEST : SITE.mood[mood]}</dt>
            <dd data-testid="unease">
              <Bar share={safe ? 0 : site.unease} alarm={mood === 2} />
            </dd>
          </dl>
          {game.ship.anchored && firstLanding(game) ? null : game.ship.anchored ? (
            <button type="button" onClick={() => session.toggleWork()}>
              {working ? SITE.stop : SITE.work} <Key of="G" />
            </button>
          ) : (
            <button type="button" onClick={() => session.toggleAnchor()}>
              {SITE.anchor} <Key of="E" />
            </button>
          )}
          {working && (
            <p class="progress" role="img" aria-label={HUD.working}>
              <Bar share={game.work?.progress ?? 0} />
            </p>
          )}
        </>
      )}
    </section>
  );
}
