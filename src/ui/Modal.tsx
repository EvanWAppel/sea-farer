import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { paper } from "./paper";

interface Props {
  label: string;
  class: string;
  onClose: () => void;
  children: ComponentChildren;
}

/** A modal dialog, so the browser moves focus in and keeps clicks and keys off the HUD behind it. */
export function Modal({ label, class: name, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Before it is painted: a frame later, a key pressed at once would go to whatever is behind it.
  useLayoutEffect(() => {
    const opener = document.activeElement;
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>("[data-first]")?.focus();
    // The dialog is removed rather than closed, so the browser won't hand focus back by itself.
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      class={`modal ${name}`}
      style={paper(label)}
      ref={dialog}
      aria-label={label}
      onClose={onClose}
    >
      {children}
    </dialog>
  );
}
