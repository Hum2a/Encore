import { Link } from 'react-router-dom';
import { GLYPH_DRILL_IDS, GLYPH_DRILL_META, glyphDrillPracticeUrl } from './glyph-drills.js';

/** Compact drill list for settings / catalogue (practice only; no streaks). */
export function GlyphDrillPicker({
  gameId,
  difficulty = 'easy',
}: {
  gameId: string;
  difficulty?: string;
}) {
  return (
    <ul className="glyph-drill-picker" aria-label="Practice drills">
      {GLYPH_DRILL_IDS.map((id) => {
        const meta = GLYPH_DRILL_META[id];
        return (
          <li key={id}>
            <Link
              className="glyph-drill-picker__card encore-focus-ring"
              to={glyphDrillPracticeUrl(gameId, id, difficulty)}
            >
              <strong>{meta.title}</strong>
              <span>{meta.detail}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
