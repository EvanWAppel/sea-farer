export interface Tab<Id extends string> {
  id: Id;
  name: string;
  /** A few words on what is worth going there for. */
  note?: string | null;
}

interface Props<Id extends string> {
  tabs: readonly Tab<Id>[];
  at: Id;
  /** What they are tabs of, where there are others on the page. */
  label?: string;
  /** The id of the page they turn, where it has one. */
  controls?: string;
  onPick: (id: Id) => void;
}

/**
 * Pages of one dialog. The arrow keys go from one to the next, and Home and End to the first and
 * the last, as they do in most places.
 */
export function Tabs<Id extends string>({ tabs, at, label, controls, onPick }: Props<Id>) {
  return (
    <div
      class="tabs"
      role="tablist"
      aria-label={label}
      onKeyDown={(e) => {
        const now = tabs.findIndex((t) => t.id === at);
        const keys: Record<string, number> = {
          ArrowRight: now + 1,
          ArrowLeft: now - 1,
          Home: 0,
          End: tabs.length - 1,
        };
        const to = keys[e.key];
        if (to === undefined) return;
        const next = tabs[to];
        // They don't go round.
        if (!next) return;
        e.preventDefault();
        onPick(next.id);
        e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[to]?.focus();
      }}
    >
      {tabs.map(({ id, name, note }) => (
        <button
          type="button"
          role="tab"
          key={id}
          aria-selected={id === at}
          aria-controls={controls}
          tabIndex={id === at ? 0 : -1}
          onClick={() => onPick(id)}
        >
          {name}
          {note && <small> {note}</small>}
        </button>
      ))}
    </div>
  );
}
