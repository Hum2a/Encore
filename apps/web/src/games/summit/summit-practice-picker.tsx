import { Link } from 'react-router-dom';
import { BrandHomeLink } from '../../components/brand-home-link.js';
import { utcTodayIso } from '../../lib/play-state-db.js';
import { useSummitPrefs } from '../../lib/game-prefs.js';
import { loadLastLoss } from './qol-local.js';
import { summitPracticePresetUrl } from './practice-presets.js';
import { SummitSkinProvider } from './slots/index.js';

const PRESETS = [
  {
    id: 'today' as const,
    title: "Today's six",
    detail: 'Same team as today on fresh battle seeds. Nothing affects your streak.',
  },
  {
    id: 'random-hard' as const,
    title: 'Random hard',
    detail: 'A new random six at Hard difficulty (higher trainer levels).',
  },
  {
    id: 'counter-types' as const,
    title: 'Counter types',
    detail: 'A role-balanced six that spreads attacking types across the team.',
  },
  {
    id: 'revenge' as const,
    title: 'Revenge of my last loss',
    detail: 'Practice against the same foe six as your last loss.',
  },
];

/** `/summit/practice` landing when no token, seed, or today param is set. */
export function SummitPracticePicker({ gameId }: { gameId: string }) {
  const { prefs } = useSummitPrefs();
  const today = utcTodayIso();
  const lastLoss = loadLastLoss();

  return (
    <SummitSkinProvider skinId={prefs.skin}>
      <main className="summit-practice-picker">
        <header className="summit-practice-picker__header">
          <BrandHomeLink className="play-nav__home encore-focus-ring" />
          <h1 className="summit-practice-picker__title">Practice</h1>
          <p className="summit-practice-picker__lede">
            Unlimited battles. Pick a preset or browse{' '}
            <Link className="encore-focus-ring" to={`/${gameId}/catalogue`}>
              Summit trials
            </Link>
            .
          </p>
        </header>
        <ul className="summit-practice-picker__list">
          {PRESETS.map((preset) => {
            const blocked = preset.id === 'revenge' && !lastLoss;
            return (
              <li key={preset.id}>
                {blocked ? (
                  <p className="summit-practice-picker__card">
                    <strong>{preset.title}</strong>
                    <span>No loss is saved on this device yet.</span>
                  </p>
                ) : (
                  <Link
                    className="summit-practice-picker__card encore-focus-ring"
                    to={summitPracticePresetUrl(gameId, preset.id, today)}
                  >
                    <strong>{preset.title}</strong>
                    <span>
                      {preset.detail}
                      {preset.id === 'revenge' && lastLoss ? ` Foe: ${lastLoss.trainerName}.` : ''}
                    </span>
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        <nav className="summit-hub__links" aria-label="Summit">
          <Link className="summit-button summit-button--quiet encore-focus-ring" to={`/${gameId}`}>
            Today
          </Link>
          <Link
            className="summit-button summit-button--quiet encore-focus-ring"
            to={`/${gameId}/archive`}
          >
            Archive
          </Link>
        </nav>
      </main>
    </SummitSkinProvider>
  );
}
