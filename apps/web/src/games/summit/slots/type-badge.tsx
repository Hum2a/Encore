import { typeIconId } from '@encore/game-summit';

/** Type label pill (own palette via --summit-type-*). Text, never colour alone. */
export function TypeBadge({ type, small }: { type: string; small?: boolean }) {
  const id = typeIconId(type);
  return (
    <span
      className={`summit-type${small ? ' summit-type--small' : ''}`}
      style={{ background: `var(--summit-type-${id}, var(--summit-type-unknown))` }}
      data-type={id}
    >
      {type === '???' ? 'Mystery' : type}
    </span>
  );
}

const CATEGORY_LABEL: Record<string, string> = {
  Physical: 'Physical',
  Special: 'Special',
  Status: 'Status',
};

export function CategoryBadge({ category }: { category: string }) {
  return (
    <span className={`summit-category summit-category--${category.toLowerCase()}`}>
      {CATEGORY_LABEL[category] ?? category}
    </span>
  );
}
