/**
 * What drives a ship (PRD §6, D-072, D-073). Any hull takes any of them, one at a time. "Power" is
 * already a word for a faction here, so these are drives. Numbers are *start values*.
 */
export const DRIVE_IDS = ["sail", "steam", "solar", "diesel", "nuclear"] as const;
export type DriveId = (typeof DRIVE_IDS)[number];

/** The ones a new game can begin with, and wash up in again after losing a ship. */
export const STARTERS = ["sail", "steam", "solar"] as const satisfies readonly DriveId[];
export type StarterId = (typeof STARTERS)[number];
