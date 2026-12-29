import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

interface Props {
  /** What it is, and the button that begins it. */
  name: string;
  /** Said when asking again. */
  about: string;
  keep: string;
  sure: string;
  onSure: () => void;
  /** One of several in a list, which is no place for a region of the page each. */
  listed?: boolean;
  /** The first button, if it is to be more than its name. */
  children?: (ask: () => void) => ComponentChildren;
}

/** Asks twice, for what there is no undoing. The keyboard goes to the safe answer, and back. */
export function Twice({ name, about, keep, sure, onSure, listed = false, children }: Props) {
  const [asked, setAsked] = useState(false);
  const box = useRef<HTMLElement | null>(null);
  const hold = (el: HTMLElement | null) => {
    box.current = el;
  };
  const was = useRef(asked);
  useEffect(() => {
    if (was.current !== asked) box.current?.querySelector("button")?.focus();
    was.current = asked;
  }, [asked]);
  const ask = () => setAsked(true);
  const inside = asked ? (
    <>
      <p>{about}</p>
      <button type="button" key="keep" class="primary" onClick={() => setAsked(false)}>
        {keep}
      </button>{" "}
      <button
        type="button"
        onClick={() => {
          setAsked(false);
          onSure();
        }}
      >
        {sure}
      </button>
    </>
  ) : (
    (children?.(ask) ?? (
      <button type="button" key="ask" onClick={ask}>
        {name}
      </button>
    ))
  );
  // The button that begins it and the one that goes through with it both say what it is of.
  return listed ? (
    <div class="twice" ref={hold}>
      {inside}
    </div>
  ) : (
    <section class="twice" aria-label={name} ref={hold}>
      {inside}
    </section>
  );
}
