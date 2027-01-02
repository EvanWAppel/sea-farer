/** How the view of the sea zooms and moves. Every number is a start value. */
export const VIEW = {
  /** Pixels per world unit. The far end isn't here: it is whatever fits the whole disc on the screen. */
  zoom: {
    start: 0.62,
    /** As close as the deck gets. */
    max: 2.2,
    /**
     * At this scale the helm locks to the ship until the player zooms toward another point.
     * A detached camera stays free all the way in.
     */
    free: 0.5,
    /** Below this, use chart marks, mapped weather and the ownership key. */
    regions: 0.16,
    /** Island lettering comes in before local detail and the end of the key. */
    islands: 0.055,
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

/** Give the view from this zoom in priority when room is tight. */
const clearIslands = 0.08;

/** Chart lettering and clearances in CSS pixels. */
export const LABEL = {
  size: 13,
  line: 14,
  gap: 4,
  step: 0.125,
  letter: 6.5,
  mark: 16,
  pole: 22,
  seal: 15,
  crossing: 18,
  hull: 14,
  pin: 2,
  slide: 8,
  leader: 36,
  count: 12,
  flagWidth: 14,
  flagHeight: 18,
  island: 15,
  clear: clearIslands,
  /** Tighter intervals at the crowded end let names slide past neighbours sooner. */
  islandZooms: [
    VIEW.zoom.islands,
    0.058,
    0.06,
    0.07,
    0.075,
    clearIslands,
    0.1,
    0.12,
    0.14,
    VIEW.zoom.regions,
  ],
  clearance: 1,
  close: 12,
  anchor: 22,
  /** A quest mark hangs this far off the top corner of a name, which needs no more room for it. */
  quest: 5,
  margin: 6,
} as const;
