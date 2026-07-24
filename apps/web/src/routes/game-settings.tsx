import { Link, useParams } from 'react-router-dom';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { ZipSettingsPanel } from '../games/zip-settings.js';
import { WendSettingsPanel } from '../games/wend-settings.js';
import { PatchesSettingsPanel } from '../games/patches-settings.js';
import { isKnownGame, listPlayerGames } from '../games/registry.js';

export function GameSettingsPage() {
  const { game = '' } = useParams();
  const entry = listPlayerGames().find((g) => g.id === game);
  const title = entry?.displayName ?? game;

  if (!isKnownGame(game)) {
    return (
      <div className="zip-settings-page">
        <p className="p-8 encore-enter--soft">Unknown game: {game}</p>
        <BrandHomeLink back className="zip-settings-page__back encore-enter encore-enter-delay-1" />
      </div>
    );
  }

  return (
    <div className="zip-settings-page">
      <header className="zip-settings-page__header">
        <Link
          to={`/${game}`}
          className="zip-settings-page__back encore-focus-ring encore-enter--soft"
          aria-label={`Back to ${title}`}
        >
          ← {title}
        </Link>
        <h1 className="zip-settings-page__title encore-enter--brand">{title} settings</h1>
      </header>

      <main className="zip-settings-page__main encore-enter encore-enter-delay-2">
        {game === 'zip' ? (
          <ZipSettingsPanel />
        ) : game === 'wend' ? (
          <WendSettingsPanel />
        ) : game === 'patches' ? (
          <PatchesSettingsPanel />
        ) : (
          <p className="zip-settings-page__soon" role="status">
            Style settings for {title} are coming soon.
          </p>
        )}
      </main>
    </div>
  );
}
