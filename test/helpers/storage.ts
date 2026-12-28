/** The browser's storage, with as much room as it is given, counted in characters. */
export class FakeStorage {
  readonly kept = new Map<string, string>();
  room = Number.POSITIVE_INFINITY;
  /** Called after every change, as another tab could be doing something in between. */
  onChange: () => void = () => {};

  getItem = (key: string): string | null => this.kept.get(key) ?? null;
  setItem = (key: string, value: string): void => {
    const others = [...this.kept].filter(([k]) => k !== key);
    const size = others.reduce((n, [k, v]) => n + k.length + v.length, key.length + value.length);
    if (size > this.room) throw new DOMException("full", "QuotaExceededError");
    this.kept.set(key, value);
    this.onChange();
  };
  removeItem = (key: string): void => {
    this.kept.delete(key);
    this.onChange();
  };
}
