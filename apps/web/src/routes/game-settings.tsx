import { Link, useParams } from 'react-router-dom';
import { ZipSettingsPanel } from '../games/zip-settings.js';
import { isKnownGame, listPlayerGames } from '../games/registry.js';

export function GameSettingsPage() {
  const { game = '' } = useParams();
  const entry = listPlayerGames().find((g) => g.id === game);
  const title = entry?.displayName ?? game;

  if (!isKnownGame(game) && game !== 'patches' && game !== 'wend') {
    return (
      <div className="zip-settings-page">
        <p className="p-8">Unknown game: {game}</p>
        <Link to="/" className="zip-settings-page__back">
          ← Encore
        </Link>
      </div>
    );
  }

  return (
    <div className="zip-settings-page">
      <header className="zip-settings-page__header">
        <Link
          to={`/${game}`}
          className="zip-settings-page__back encore-focus-ring"
          aria-label={`Back to ${title}`}
        >
          ← {title}
        </Link>
        <h1 className="zip-settings-page__title">{title} settings</h1>
      </header>

      <main className="zip-settings-page__main">
        {game === 'zip' ? (
          <ZipSettingsPanel />
        ) : (
          <p className="zip-settings-page__soon" role="status">
            Style settings for {title} are coming soon. Zip already has a full cosmetics panel.
          </p>
        )}
      </main>
    </div>
  );
}
