import { useState } from "preact/hooks";
import { ashoreOn, eachEats, handsWanted, worstOn } from "../../app/empire";
import { holdingInWords } from "../../app/harbour";
import type { PageId } from "../../app/pages";
import { crewCallsIt, officialName } from "../../app/places";
import { hasWorkshop } from "../../app/workshop";
import { ASHORE, EMPIRE, STAGE_WORDS, WORST } from "../../content/empire-words";
import { CREW_WORDS } from "../../content/fleet-words";
import type { Category } from "../../content/levels";
import { PORT } from "../../content/text";
import { hamlet } from "../../render/hamlets";
import { mostHands } from "../../sim/fittings";
import type { Game } from "../../sim/game";
import { spareHands } from "../../sim/people";
import { inPort, openPortHere } from "../../sim/port";
import type { Holding } from "../../sim/state";
import { islandById } from "../../sim/world";
import { Choice } from "../Choice";
import { Crew } from "../port/Crew";
import { Market } from "../port/Market";
import { Picture } from "../port/Picture";
import type { Props } from "../port/Port";
import { ShipPage } from "../port/ShipPage";
import { Shore } from "../port/Shore";
import { Stores } from "../port/Stores";
import type { Section } from "../port/section";
import { UrShop } from "../port/UrShop";
import { Workshop } from "../port/Workshop";
import { Twice } from "../Twice";
import { Buildings } from "./Buildings";
import { Stability } from "./Stability";

/**
 * Which pages an island of the player's has: the ship first, if there is a harbour to see to it,
 * and the workshop where there is one, or a slip to build on.
 */
function pagesOf(game: Game): PageId[] {
  const pages: PageId[] = [];
  if (inPort(game)) pages.push("ship", "crew");
  pages.push("island");
  if (hasWorkshop(game)) pages.push("workshop");
  if (openPortHere(game)) pages.push("market");
  return pages;
}

/** Ashore on an island you hold: whatever its harbour does, its stores, its hands and its buildings. */
export function Ashore({ session, order, onLeave }: Props) {
  const { game, aside } = session;
  // The workshop's own tab, kept here so that it is still open after a look at another page.
  const [kind, setKind] = useState<Category | null>(null);
  const holding = ashoreOn(game);
  if (!holding) throw new Error("this island isn't yours");
  const { island } = holding;
  const port = openPortHere(game);
  // A narrow channel can put somebody else's market in reach as well.
  const elsewhere =
    port && port.island !== island ? { market: officialName(game, port.island) } : {};
  /** Gone from here first, or there would be nowhere for the page to be about. */
  const letGo = () => {
    onLeave();
    order({ type: "abandon", island });
  };
  const at = { game, order };
  return (
    <Shore
      game={game}
      island={island}
      name={officialName(game, island)}
      crew={crewCallsIt(game, island)}
      picture={
        <Picture
          place={{
            of: "held",
            island: islandById(game.world, island),
            holding,
            village: hamlet(game, islandById(game.world, island)),
          }}
          label={holdingInWords(game, holding)}
        />
      }
      says={aside ?? PORT.waits}
      pages={pagesOf(game)}
      elsewhere={elsewhere}
      onLeave={onLeave}
    >
      {(page) => (
        <>
          {page === "ship" && <ShipPage {...at} />}
          {page === "crew" && <Crew {...at} />}
          {page === "island" && (
            <>
              <div>
                {/* Where there is a workshop, the stores are at the top of its page. */}
                {!hasWorkshop(game) && <Stores {...at} />}
                <UrShop {...at} island={island} />
                <Garrison {...at} holding={holding} />
                <Twice
                  name={ASHORE.letGo}
                  about={port?.island === island ? ASHORE.letGoPort : ASHORE.letGoAbout}
                  keep={ASHORE.keep}
                  sure={ASHORE.letGoSure}
                  onSure={letGo}
                />
              </div>
              <div>
                <HowItStands game={game} holding={holding} />
                <Buildings {...at} holding={holding} />
              </div>
            </>
          )}
          {page === "workshop" && (
            <Workshop {...at} say={(text) => session.tell(text)} kind={kind} onKind={setKind} />
          )}
          {page === "market" && port && <Market {...at} port={port} />}
        </>
      )}
    </Shore>
  );
}

type OnIsland = Section & { holding: Holding };

function HowItStands({ game, holding }: { game: Game; holding: Holding }) {
  return (
    <section aria-label={ASHORE.standing}>
      <h3>{ASHORE.standing}</h3>
      <p class="stands">
        <strong data-testid="stage">{STAGE_WORDS[holding.stage]}</strong>
        <span>
          {EMPIRE.stability} {EMPIRE.outOf(holding.stability)}
        </span>
      </p>
      <Stability at={holding.stability} stage={holding.stage} />
      <p data-testid="worst">{worstOn(game, holding)?.says ?? WORST.none}</p>
    </section>
  );
}

/** Hands ashore, and moving them between here and the boat. */
function Garrison({ game, holding, order }: OnIsland) {
  const { garrison } = holding;
  const { hands } = game.ship;
  const spare = spareHands(game);
  const full = hands >= mostHands(game.ship);
  return (
    <section aria-label={ASHORE.hands}>
      <h3>{ASHORE.hands}</h3>
      <p>
        <span data-testid="garrison">
          {ASHORE.handsAbout(garrison, handsWanted(game, holding))}
        </span>{" "}
        {ASHORE.eats(eachEats(game, holding))}
      </p>
      <div class="choices">
        <Choice
          name={ASHORE.land}
          says={
            spare > 0
              ? ASHORE.landLeaves(hands - 1)
              : hands > 1
                ? CREW_WORDS.landNamed
                : ASHORE.landLast
          }
          can={spare > 0}
          onChoose={() => order({ type: "station", hands: 1 })}
        />
        <Choice
          name={ASHORE.takeBack}
          says={
            garrison === 0
              ? ASHORE.takeNobody
              : full
                ? ASHORE.takeFull
                : ASHORE.takeLeaves(garrison - 1)
          }
          can={garrison > 0 && !full}
          onChoose={() => order({ type: "station", hands: -1 })}
        />
      </div>
    </section>
  );
}
