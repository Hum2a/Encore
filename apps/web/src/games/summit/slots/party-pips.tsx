export interface PartyPipsProps {
  /** One entry per team slot. `unknown` = not yet seen (the trainer's unrevealed Pokémon). */
  pips: ReadonlyArray<'standing' | 'down' | 'unknown'>;
  label: string;
}

/** Six pips: standing, knocked out or not yet seen. Text summary for screen readers. */
export function PartyPips({ pips, label }: PartyPipsProps) {
  const standing = pips.filter((p) => p !== 'down').length;
  return (
    <div
      className="summit-pips"
      role="img"
      aria-label={`${label}: ${standing} of ${pips.length} still standing`}
    >
      {pips.map((pip, i) => (
        <span key={i} className={`summit-pip summit-pip--${pip}`} />
      ))}
    </div>
  );
}
