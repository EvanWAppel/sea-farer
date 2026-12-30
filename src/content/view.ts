/** How the view of the sea zooms and moves. Every number is a start value. */
export const VIEW = {
  /** Pixels per world unit. The far end isn't here: it is whatever fits the whole disc on the screen. */
  zoom: {
    start: 0.62,
    /** As close as the deck gets. */
    max: 2.2,
    /**
     * From here in, the view follows the ship. Further out it can be dragged about. It has to be past
     * `DRAWING.zoom.full`, or no drawing could be looked at from anywhere but beside it.
     */
    free: 0.5,
    /**
     * Further out than this the chart names regions and shows whose they are, and the legend is up.
     * Closer in it names islands.
     */
    regions: 0.16,
  },
  /** The whole disc is fitted to this much more than its own radius, which leaves space round it. */
  margin: 1.07,
  /** What one press of a zoom key or button multiplies the zoom by. */
  step: 1.2,
  /** How hard the wheel zooms: the power of e for each unit it is turned. */
  wheel: 0.0015,
  /** Seconds for the view to glide out to the whole chart, or back to the ship. */
  glide: 0.45,
  /** A press that moves this many pixels is a drag, and no longer a click. */
  drag: 4,
  pick: { boat: 14, site: 12, island: 6 },
} as const;

/** The buttons that move the view: what is on each, and what it is called aloud. */
export const VIEW_WORDS = {
  zoomOut: { on: "−", label: "Zoom out" },
  zoomIn: { on: "+", label: "Zoom in" },
  toShip: { on: "Ship", label: "Back to the ship" },
} as const;
