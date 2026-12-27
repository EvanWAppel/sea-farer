import type { Session } from "../app/session";
import { GOODS } from "../content/goods";
import { SITE_KINDS } from "../content/sites";
import { HUD, SITE } from "../content/text";
import { inPort } from "../sim/port";
import { moodOf, siteInReach } from "../sim/sites";
import { Bar } from "./ShipCard";
import { wordsFor } from "./words";

/** What there is to do right here: a site to work, or home to go ashore at. */
export function SiteCard({ session, onPort }: { session: Session; onPort: () => void }) {
  const { game } = session;
  if (inPort(game))
    return (
      <section class="card site" aria-label={SITE.home}>
        <h2>{SITE.home}</h2>
        <p>{SITE.homeAbout}</p>
        <button type="button" class="primary" onClick={onPort}>
          {SITE.ashore} (F)
        </button>
      </section>
    );

  const site = siteInReach(game);
  if (!site) return null;
  const words = SITE_KINDS[site.kind];
  const mood = moodOf(site);
  const shut = site.shutUntil !== null;
  const says = shut ? words.closed : [words.quiet, words.noticed, words.uneasy][mood];
  const working = game.work?.site === site.id;

  return (
    <section class="card site" aria-label={words.name} data-mood={shut ? 0 : mood}>
      <h2 data-testid="site">{words.name}</h2>
      <p>{says}</p>
      {!shut && (
        <>
          <dl>
            <dt>{GOODS[words.good].name}</dt>
            <dd>
              {wordsFor(site.stock / site.max, SITE.left)}
              <Bar share={site.stock / site.max} />
            </dd>
            <dt>{SITE.mood[mood]}</dt>
            <dd data-testid="unease">
              <Bar share={site.unease} alarm={mood === 2} />
            </dd>
          </dl>
          {game.ship.anchored ? (
            <button type="button" onClick={() => session.toggleWork()}>
              {working ? SITE.stop : SITE.work} (G)
            </button>
          ) : (
            <button type="button" onClick={() => session.toggleAnchor()}>
              {SITE.anchor} (E)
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
