const TIERS = [
  { id: 'easy', label: 'Easy', blurb: 'The trainer slips up often.' },
  { id: 'medium', label: 'Medium', blurb: "The trainer's usual game." },
  {
    id: 'hard',
    label: 'Hard',
    blurb: 'No mistakes, every sure knockout taken, and their team is 5 levels higher.',
  },
] as const;

/**
 * Summit's difficulty tiers (v2): the same six every tier, a different
 * trainer mind. Each tier keeps its own daily, streak and board. Lives in the
 * main bundle (the Summit shell), so it does not import the game package.
 */
export function SummitTierPicker({
  value,
  options,
  onChange,
}: {
  value: string;
  options: readonly string[];
  onChange: (tier: string) => void;
}) {
  const tiers = TIERS.filter((t) => options.includes(t.id));
  if (tiers.length < 2) return null;
  const current = tiers.find((t) => t.id === value);
  return (
    <div className="summit-tiers">
      <div className="summit-tiers__group" role="radiogroup" aria-label="Difficulty">
        {tiers.map((tier) => (
          <button
            key={tier.id}
            type="button"
            role="radio"
            aria-checked={tier.id === value}
            className={`summit-tiers__option encore-focus-ring${
              tier.id === value ? ' summit-tiers__option--active' : ''
            }`}
            onClick={() => onChange(tier.id)}
          >
            {tier.label}
          </button>
        ))}
      </div>
      {current ? <p className="summit-tiers__blurb">{current.blurb}</p> : null}
    </div>
  );
}
