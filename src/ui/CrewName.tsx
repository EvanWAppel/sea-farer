/** What the crew calls a place, once and quietly, on the line under what the chart calls it. */
export function CrewName({ says }: { says: string }) {
  return (
    <span class="aka" data-testid="crew-name">
      {says}
    </span>
  );
}
