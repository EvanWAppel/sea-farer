import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { crewCallsIt, officialName, officialRegion } from "../app/places";
import { CLAIM_WORDS } from "../content/claiming";
import { greetingFor, WELCOME, type Welcome } from "../content/reception";
import { EDEN, lines, OLD_MAN, SEA } from "../content/seas/reasonable";
import { written } from "../sim/sea-memory";
import { treeStopped } from "../sim/seas/reasonable";
import type { Game } from "../sim/state";
import { islandById } from "../sim/world";
import { narration } from "./inherent-vice";
import { plateFor } from "./plate";
import { portraitUrl } from "./portrait";
import { useScrolls } from "./scrolls";
import "./welcome.css";

type Face = {
  name: string;
  portrait: string;
  description: string;
  hurt?: string | true;
  mark?: "dust" | "sleeve";
  line?: string;
  opening?: string | undefined;
};

export function Portrait({
  person,
  mood,
  sea,
  game,
  island,
}: Location & { person: Face; mood: Welcome; sea?: string }) {
  const tile =
    typeof person.hurt === "string" || mood === "neutral"
      ? null
      : greetingFor(person.name, mood).tile;
  const portrait = typeof person.hurt === "string" ? { portrait: person.hurt } : person;
  const image = (
    <span
      class={
        person.mark
          ? `islander ${person.mark}`
          : person.hurt === true
            ? "islander bruised"
            : "islander"
      }
    >
      <img
        src={portraitUrl(tile ?? portrait)}
        alt={
          person.mark
            ? (person.mark === "dust" ? EDEN.clean : EDEN.torn)(person.name)
            : person.hurt
              ? CLAIM_WORDS.hurt(person.name)
              : tile
                ? `${person.name} · ${WELCOME[mood]}`
                : person.description
        }
        style={
          tile
            ? {
                width: `${100 * tile.columns}%`,
                transform: `translate(${(-100 * tile.column) / tile.columns}%, ${-50 * tile.row}%)`,
              }
            : undefined
        }
      />
    </span>
  );
  if (!sea) return image;
  return (
    <figure class="plate" style={plateFor(sea)}>
      {image}
      {game && island !== undefined && (
        <figcaption>
          <strong>{officialName(game, island)}</strong>
          {sea} · {crewCallsIt(game, island)}
        </figcaption>
      )}
    </figure>
  );
}

type Location = { game?: Game; island?: number | undefined };
type Greeting = Location & {
  person: Face;
  mood: Welcome | null;
  children?: ComponentChildren;
};

/** Keep at most the turn just read. The preceding line is visual context only. */
export function usePreviousLine(line: string | undefined) {
  const last = useRef<{ line: string | undefined; previous?: string | undefined }>({ line });
  useLayoutEffect(() => {
    if (last.current.line !== line) last.current = { line, previous: last.current.line };
  }, [line]);
  return last.current.line === line ? last.current.previous : last.current.line;
}

export function Turn({
  previous,
  children,
  speaker,
}: {
  previous: string | undefined;
  children: ComponentChildren;
  speaker: string;
}) {
  const ref = useScrolls<HTMLElement>();
  const old = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const line = old.current;
    if (!box || !line) return;
    const fitPrevious = () => {
      line.hidden = false;
      line.hidden = box.scrollHeight > box.clientHeight;
    };
    fitPrevious();
    const observer = new ResizeObserver(fitPrevious);
    observer.observe(box);
    return () => observer.disconnect();
  }, [previous]);
  return (
    <section class="turn-body" ref={ref} aria-label={speaker} data-speaker={speaker}>
      {previous && (
        <p ref={old} class="previous" aria-hidden="true">
          {previous}
        </p>
      )}
      {children}
    </section>
  );
}

export function Exchange({
  person,
  mood,
  label = person?.name,
  game,
  island,
  children,
}: Location & {
  person: Face | null | undefined;
  mood: Welcome | null;
  label?: string;
  children: ComponentChildren;
}) {
  const sea = game
    ? officialRegion(
        game,
        island === undefined ? game.region : islandById(game.world, island).region,
      )
    : SEA;
  return (
    <div class="exchange">
      {person?.portrait && (
        <Portrait
          person={person}
          mood={mood ?? "neutral"}
          sea={sea}
          {...(game && { game, island })}
        />
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: The group includes the story as well as the answers. */}
      <div class="speech" role="group" aria-label={label} ref={useScrolls<HTMLDivElement>()}>
        {children}
      </div>
    </div>
  );
}

export function WelcomeAshore({
  person,
  mood,
  children,
  compact,
  named = false,
}: Greeting & { compact?: boolean; named?: boolean }) {
  const words = (
    <div class="greeting">
      {!named && (
        <header class="speaker">
          <strong>{person.name}</strong> {mood && <small>· {WELCOME[mood]}</small>}
        </header>
      )}
      {person.opening && <p class="scene">{person.opening}</p>}
      <p>{narration(person.line ?? greetingFor(person.name, mood ?? "neutral").line)}</p>
      {children}
    </div>
  );
  if (!compact) return words;
  return (
    <div class={person.portrait ? "welcome-ashore" : "shopkeeper"} data-testid="welcome">
      {person.portrait && <Portrait person={person} mood={mood ?? "neutral"} />}
      {words}
    </div>
  );
}

export function Topics({ game, island, name }: { game: Game; island: number; name: string }) {
  const land = islandById(game.world, island);
  const topics = written(game.world, land.region)?.memories?.[name]?.topics;
  const entries = Object.entries(topics ?? {});
  if (game.claims.things.includes(EDEN.necklace))
    entries.push([EDEN.offer, lines["Anybody offered it"]]);
  if (land.name === OLD_MAN && treeStopped(game)) {
    const rumour = game.world.ports.find((p) => {
      const at = islandById(game.world, p.island);
      return !game.world.islands.some((i) => i.region === at.region && i.seen);
    });
    if (rumour) {
      const at = islandById(game.world, rumour.island);
      const region = game.world.regions[at.region];
      if (region) entries.push([EDEN.gossip, EDEN.news(region.name, at.name, rumour.makes)]);
    }
  }
  return (
    <>
      {entries.map(([topic, text]) => (
        <details key={topic}>
          <summary>{topic}</summary>
          <p>{text}</p>
        </details>
      ))}
    </>
  );
}

export function GreetingPage({ person, mood, children, ...place }: Greeting) {
  return (
    <div class="wide" data-testid="welcome">
      <Exchange {...place} person={person} mood={mood}>
        <WelcomeAshore person={person} mood={mood} />
        {children}
      </Exchange>
    </div>
  );
}
