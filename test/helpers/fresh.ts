/** Each file builds its own templates. Even the first caller gets a private copy. */
export function fresh<T extends object, K = void>(build: (key: K) => T): (key: K) => T {
  const templates = new Map<K, T>();
  return (key) => {
    let template = templates.get(key);
    if (!template) {
      template = build(key);
      templates.set(key, template);
    }
    return structuredClone(template);
  };
}
