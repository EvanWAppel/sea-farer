interface Props {
  name: string;
  /** What to call it for whoever can't see where it is. */
  label?: string;
  onOpen: (text: string) => void;
}

export function OpenFile({ name, label, onOpen }: Props) {
  return (
    <label class="file">
      {name}
      <input
        type="file"
        aria-label={label}
        accept=".json,application/json"
        onChange={async (e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          const text = await file.text();
          // So that the same file can be chosen again.
          input.value = "";
          onOpen(text);
        }}
      />
    </label>
  );
}
