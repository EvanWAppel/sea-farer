export function required<T>(value: T | null | undefined): T {
  if (value == null) throw Error("missing fixture for The United");
  return value;
}
