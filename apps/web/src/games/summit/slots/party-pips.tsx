export interface PartyPipsProps {
  /** One entry per team slot. `unknown` = not yet seen (the trainer's unrevealed Pokémon). */
  pips: ReadonlyArray<'standing' | 'down' | 'unknown'>;
  label: string;
  /** Names aligned with pips, used when a fainted pip scrolls the log (SU02). */
  names?: readonly string[];
  onFainted?: (index: number, name: string) => void;
}

/** Six pips: standing, knocked out or not yet seen. Text summary for screen readers. */
export function PartyPips({ pips, label, names, onFainted }: PartyPipsProps) {
  const standing = pips.filter((p) => p !== 'down').length;
  return (
    <div
      className="summit-pips"
      role="group"
      aria-label={`${label}: ${standing} of ${pips.length} still standing`}
    >
      {pips.map((pip, i) => {
        const name = names?.[i] ?? `${label} ${i + 1}`;
        if (pip === 'down' && onFainted) {
          return (
            <button
              key={i}
              type="button"
              className="summit-pip summit-pip--down summit-pip--button encore-focus-ring"
              aria-label={`Scroll the log to ${name}'s knockout`}
              onClick={() => onFainted(i, name)}
            />
          );
        }
        return <span key={i} className={`summit-pip summit-pip--${pip}`} />;
      })}
    </div>
  );
}
