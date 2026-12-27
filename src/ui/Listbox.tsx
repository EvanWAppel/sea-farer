import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";

export interface Option<Id> {
  id: Id;
  testId: string;
  children: ComponentChildren;
}

interface Props<Id> {
  label: string;
  /** Options in groups with a heading each, or in one without. */
  groups: readonly { name?: string; options: readonly Option<Id>[] }[];
  picked: Id;
  /** Whether the keyboard starts here when the dialog opens. */
  first?: boolean;
  onPick: (id: Id) => void;
}

/** One tab stop. Up and down pick the next thing, and the page beside it follows. */
export function Listbox<Id extends string | number>(props: Props<Id>) {
  const { label, groups, picked, first = false, onPick } = props;
  const box = useRef<HTMLDivElement>(null);
  const ids = groups.flatMap((g) => g.options.map((o) => o.id));
  return (
    <div
      class="picks"
      role="listbox"
      aria-label={label}
      ref={box}
      onKeyDown={(e) => {
        const at = ids.indexOf(picked);
        const last = ids.length - 1;
        const keys: Record<string, number> = {
          ArrowDown: at + 1,
          ArrowUp: at - 1,
          Home: 0,
          End: last,
        };
        const to = keys[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const id = ids[to];
        if (id === undefined) return;
        onPick(id);
        box.current?.querySelectorAll<HTMLElement>("[role=option]")[to]?.focus();
      }}
    >
      {groups.map(({ name, options }, i) => (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset can't be in a listbox
        <div role="group" class="group" aria-label={name} key={name ?? i}>
          {name && options.length > 0 && <h3>{name}</h3>}
          {options.map(({ id, testId, children }) => (
            <button
              type="button"
              role="option"
              key={id}
              aria-selected={id === picked}
              tabIndex={id === picked ? 0 : -1}
              data-first={(first && id === picked) || undefined}
              data-testid={testId}
              onClick={() => onPick(id)}
            >
              {children}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
