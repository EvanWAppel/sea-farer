import type { ComponentChildren } from "preact";
import { CLAIM_WORDS } from "../content/claiming";
import { greetingFor, WELCOME, type Welcome } from "../content/reception";
import { portraitUrl } from "./portrait";
import { useScrolls } from "./scrolls";
import "./welcome.css";

type Face = {
  name: string;
  portrait: string;
  description: string;
  hurt?: string | true;
  line?: string;
  opening?: string | undefined;
};

export function Portrait({ person, mood }: { person: Face; mood: Welcome }) {
  const tile =
    typeof person.hurt === "string" || mood === "neutral"
      ? null
      : greetingFor(person.name, mood).tile;
  const portrait = typeof person.hurt === "string" ? { portrait: person.hurt } : person;
  return (
    <span class={person.hurt === true ? "islander bruised" : "islander"}>
      <img
        src={portraitUrl(tile ?? portrait)}
        alt={
          person.hurt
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
}

type Greeting = {
  person: Face;
  mood: Welcome | null;
  children?: ComponentChildren;
};

/** Keep every answer in the same scrolling column as the speaker's words. */
export function Exchange({
  person,
  mood,
  label = person?.name,
  children,
}: {
  person: Face | null | undefined;
  mood: Welcome | null;
  label?: string;
  children: ComponentChildren;
}) {
  return (
    <div class="exchange">
      {person?.portrait && <Portrait person={person} mood={mood ?? "neutral"} />}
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
}: Greeting & { compact?: boolean }) {
  const words = (
    <div class="greeting">
      <strong>{person.name}</strong> {mood && <small>· {WELCOME[mood]}</small>}
      {person.opening && <p>{person.opening}</p>}
      <p>{person.line ?? greetingFor(person.name, mood ?? "neutral").line}</p>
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

export function GreetingPage({ person, mood, children }: Greeting) {
  return (
    <div class="wide" data-testid="welcome">
      <Exchange person={person} mood={mood}>
        <WelcomeAshore person={person} mood={mood} />
        {children}
      </Exchange>
    </div>
  );
}
