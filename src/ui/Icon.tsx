// The supplied paths from docs/backlog/ui-polish/icons.svg. Inline use works in the shared library too.
const marks = {
  hull: <path d="M3 11h18l-3 7H6zM8 11V6h7l2 5" />,
  sails: <path d="M12 3v18M12 4c5 2 7 7 7 12h-7M12 7c-3 2-5 5-6 9h6" />,
  engine: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2" />
    </>
  ),
  fuel: <path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" />,
  crew: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c0-4 3-6 6-6s6 2 6 6M15 5.5a3 3 0 0 1 0 5M17 14.5c2.500.6 4 2.600 4 5.500" />
    </>
  ),
  hold: <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />,
  food: <path d="M3 12c4-6 10-6 14 0-4 6-10 6-14 0zM17 12l4-4v8zM7.500 11.500v.1" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9.500 10c0-2.500 5-2.500 5 0M9.500 14c0 2.500 5 2.500 5 0" />
    </>
  ),
  isle: (
    <path d="M3 18c3-2 15-2 18 0M12 17V8M12 8c-1-3-4-4-6-2M12 8c1-3 4-4 6-2M12 8c-3-1-5 1-5 3M12 8c3-1 5 1 5 3" />
  ),
  warn: <path d="M12 4l9 16H3zM12 10v5M12 17.500v.1" />,
  tip: (
    <path d="M9 18h6M10 21h4M8.500 15c-2-1.500-3-3.500-3-5.500a6.500 6.500 0 0 1 13 0c0 2-1 4-3 5.500z" />
  ),
  news: <path d="M4 6h16v12H4zM4 7l8 6 8-6" />,
  anchor: (
    <>
      <circle cx="12" cy="5" r="2" />
      <path d="M12 7v14M8 11h8M4 14c1 5 4 7 8 7s7-2 8-7" />
    </>
  ),
  wind: <path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7" />,
  pause: <path d="M8 5v14M16 5v14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  star: <path d="M12 3l2.500 6.500L21 12l-6.500 2.500L12 21l-2.500-6.500L3 12l6.500-2.500z" />,
  depth: <path d="M3 7c3 2 6-2 9 0s6-2 9 0M12 11v9M9 17l3 3 3-3" />,
};
export function Icon({ name }: { name: keyof typeof marks }) {
  return (
    <svg aria-hidden="true" class="icon" viewBox="0 0 24 24">
      {marks[name]}
    </svg>
  );
}
