import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

interface Props {
  label: string;
  class: string;
  onClose: () => void;
  children: ComponentChildren;
}

/** A modal dialog, so the browser moves focus in and keeps clicks and keys off the HUD behind it. */
export function Modal({ label, class: name, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>("[data-first]")?.focus();
  }, []);
  return (
    <dialog class={`modal ${name}`} ref={dialog} aria-label={label} onClose={onClose}>
      {children}
    </dialog>
  );
}
