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
  onPick: (id: Id) => void;
}

/** Pages of one dialog. The arrow keys go from one to the next, as they do in most places. */
export function Tabs<Id extends string>({ tabs, at, label, onPick }: Props<Id>) {
  return (
    <div
      class="tabs"
      role="tablist"
      aria-label={label}
      onKeyDown={(e) => {
        const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        const next = tabs[tabs.findIndex((t) => t.id === at) + by];
        if (by === 0 || !next) return;
        e.preventDefault();
        onPick(next.id);
        const buttons = e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]");
        buttons[tabs.indexOf(next)]?.focus();
      }}
    >
      {tabs.map(({ id, name, note }) => (
        <button
          type="button"
          role="tab"
          key={id}
          aria-selected={id === at}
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
