import { greetingFor, WELCOME, type Welcome } from "../content/reception";
import { portraitUrl } from "./portrait";
import "./welcome.css";

type Face = { name: string; portrait: string; description: string };

export function Portrait({ person, mood }: { person: Face; mood: Welcome }) {
  const { tile } = greetingFor(person.name, mood);
  return (
    <span class="islander">
      <img
        src={portraitUrl(tile ?? person)}
        alt={tile ? `${person.name} · ${WELCOME[mood]}` : person.description}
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

export function WelcomeAshore({ person, mood }: { person: Face; mood: Welcome }) {
  return (
    <div class="welcome-ashore" data-testid="welcome">
      <Portrait person={person} mood={mood} />
      <div>
        <strong>{person.name}</strong> <small>· {WELCOME[mood]}</small>
        <p>{greetingFor(person.name, mood).line}</p>
      </div>
    </div>
  );
}
