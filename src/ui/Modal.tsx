import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { paper } from "./paper";

interface Props {
  label: string;
  class: string;
  onClose: () => void;
  children: ComponentChildren;
  locked?: boolean;
  describedBy?: string;
}

/** The dialog opened last. One that takes another's place opens before the other has quite gone. */
let latest: { current: Element | null } | null = null;

/** A modal dialog, so the browser moves focus in and keeps clicks and keys off the HUD behind it. */
export function Modal({ label, class: name, onClose, children, locked, describedBy }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  // Before it is painted: a frame later, a key pressed at once would go to whatever is behind it.
  useLayoutEffect(() => {
    opener.current = document.activeElement;
    latest = opener;
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>("[data-first]")?.focus();
    // Focus Go on for the keyboard, but let someone reading a long turn start at the top.
    if (describedBy && dialog.current) dialog.current.scrollTop = 0;
  }, []);
  // The dialog is removed rather than closed, so the browser won't hand focus back by itself. Only once
  // it has gone, because nothing behind an open one can take it.
  useEffect(
    () => () => {
      const { current } = opener;
      // By now what had the focus in this one is off the page, or the body had it.
      if (
        latest &&
        latest !== opener &&
        (latest.current === document.body || !latest.current?.isConnected)
      )
        latest.current = current;
      if (current instanceof HTMLElement && current.isConnected) current.focus();
    },
    [],
  );
  return (
    <dialog
      class={`modal ${name}`}
      style={paper(label)}
      ref={dialog}
      aria-label={label}
      aria-describedby={describedBy}
      onCancel={locked ? (e) => e.preventDefault() : undefined}
      onClose={onClose}
    >
      {children}
    </dialog>
  );
}
