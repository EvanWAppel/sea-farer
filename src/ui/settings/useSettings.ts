import { useEffect, useReducer } from "preact/hooks";
import { onChange, type Settings, settings } from "../../app/settings";

/** The settings, for a component that is to be drawn again when they change. */
export function useSettings(): Settings {
  const [, refresh] = useReducer((n: number, _: undefined) => n + 1, 0);
  useEffect(() => onChange(() => refresh(undefined)), []);
  return settings();
}
