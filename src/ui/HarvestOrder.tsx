import { harvestStatus } from "../app/harvest";
import type { Session } from "../app/session";
import { HARVEST_ORDER as WORDS } from "../content/harvest";
import { SITE_KINDS } from "../content/sites";
import { moodOf, siteById } from "../sim/sites";
import type { Captain } from "../sim/state";
import { Bar } from "./Condition";

function Stop({ session, id }: { session: Session; id: number | null }) {
  return (
    <button type="button" onClick={() => session.order({ type: "work", on: false, id })}>
      {WORDS.stop}
    </button>
  );
}

export function HarvestOrder({
  session,
  captain,
}: {
  session: Session;
  captain: Captain | undefined;
}) {
  const { game } = session;
  const { course } = captain ?? game;
  if (!course?.harvest) return null;
  const site = siteById(game.world, course.harvest.site);
  const status = harvestStatus(game, captain);
  return (
    <div class="harvest-order">
      <div role="status">{status}</div>
      {WORDS.remaining(Math.floor(site.stock), site.max)}
      <Bar share={site.stock / site.max} />
      <Stop session={session} id={captain?.id ?? null} />
    </div>
  );
}

/** Stay actionable even when a different ship is selected or the worker is off the chart. */
export function HarvestWarnings({ session }: { session: Session }) {
  const { game } = session;
  return (
    <div class="harvest-alerts">
      {[game, ...game.captains].map((owner) => {
        const { course, called } = owner;
        if (!course?.arrived || !course.harvest) return null;
        const site = siteById(game.world, course.harvest.site);
        if (site.shutUntil !== null || moodOf(site, game) !== 2) return null;
        const id = "id" in owner ? owner.id : null;
        return (
          <div
            class="harvest-alert"
            role="alert"
            key={id ?? "flagship"}
            data-testid="harvest-warning"
          >
            <strong>{WORDS.warning}</strong>
            <span>
              {called} · {SITE_KINDS[site.kind].name}
            </span>
            <span>{WORDS.risk}</span>
            <Stop session={session} id={id} />
          </div>
        );
      })}
    </div>
  );
}
