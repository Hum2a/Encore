import { useId, useState } from 'react';

export interface GlossaryPopProps {
  label: string;
  body: string | null | undefined;
  kind: 'ability' | 'item';
}

/**
 * One-tap ability / item glossary from a team card (C04).
 * Shows the name as a button; expands the description without leaving the card.
 */
export function GlossaryPop({ label, body, kind }: GlossaryPopProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (!body) {
    return <strong>{label}</strong>;
  }
  return (
    <span className={`summit-glossary summit-glossary--${kind}`}>
      <button
        type="button"
        className="summit-glossary__trigger encore-focus-ring"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
      </button>
      {open ? (
        <span className="summit-glossary__panel" id={panelId} role="note">
          {body}
        </span>
      ) : null}
    </span>
  );
}
