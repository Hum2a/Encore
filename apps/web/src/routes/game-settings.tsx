import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BetaLockedNotice } from '../components/beta-locked.js';
import { BrandHomeLink } from '../components/brand-home-link.js';
import { StitchSettingsPanel } from '../games/stitch-settings.js';
import { WeaveSettingsPanel } from '../games/weave-settings.js';
import { QuiltSettingsPanel } from '../games/quilt-settings.js';
import { GlyphSettingsPanel } from '../games/glyph-settings.js';
import { AtlasSettingsPanel } from '../games/atlas-settings.js';
import { KinshipSettingsPanel } from '../games/kinship-settings.js';
import { ParlanceSettingsPanel } from '../games/parlance-settings.js';
import { StackSettingsPanel } from '../games/stack-settings.js';
import { GroveSettingsPanel } from '../games/grove-settings.js';
import { SummitSettingsPanel } from '../games/summit-settings.js';
import {
  isAtlasGameId,
  isGlyphGameId,
  isKnownGame,
  isSummitGameId,
  listPlayerGames,
} from '../games/registry.js';
import { useCatalogAccess } from '../lib/beta-access.js';

export function GameSettingsPage() {
  const { game = '' } = useParams();
  const [params] = useSearchParams();
  const requestedReturn = params.get('returnTo');
  const returnTo =
    requestedReturn &&
    (requestedReturn === `/${game}` ||
      requestedReturn.startsWith(`/${game}/`) ||
      requestedReturn.startsWith(`/${game}?`))
      ? requestedReturn
      : `/${game}`;
  const entry = listPlayerGames().find((g) => g.id === game);
  const title = entry?.displayName ?? game;
  const catalogAccess = useCatalogAccess(game);

  if (!isKnownGame(game)) {
    return (
      <div className="stitch-settings-page">
        <p className="p-8 encore-enter--soft">Unknown game: {game}</p>
        <BrandHomeLink
          back
          className="stitch-settings-page__back encore-enter encore-enter-delay-1"
        />
      </div>
    );
  }

  if (catalogAccess === 'loading') {
    return <p className="p-8 encore-enter--soft">Loading…</p>;
  }
  if (catalogAccess === 'locked') {
    return <BetaLockedNotice />;
  }

  return (
    <div className="stitch-settings-page">
      <header className="stitch-settings-page__header">
        <Link
          to={returnTo}
          className="stitch-settings-page__back encore-focus-ring encore-enter--soft"
          aria-label={`Back to ${title}`}
        >
          ← {title}
        </Link>
        <h1 className="stitch-settings-page__title encore-enter--brand">{title} settings</h1>
      </header>

      <main className="stitch-settings-page__main encore-enter encore-enter-delay-2">
        {isSummitGameId(game) ? (
          <SummitSettingsPanel />
        ) : game === 'parlance' ? (
          <ParlanceSettingsPanel />
        ) : game === 'stack' ? (
          <StackSettingsPanel />
        ) : game === 'kinship' ? (
          <KinshipSettingsPanel />
        ) : game === 'grove' ? (
          <GroveSettingsPanel />
        ) : isAtlasGameId(game) ? (
          <AtlasSettingsPanel />
        ) : game === 'stitch' ? (
          <StitchSettingsPanel />
        ) : game === 'weave' ? (
          <WeaveSettingsPanel />
        ) : game === 'quilt' ? (
          <QuiltSettingsPanel />
        ) : isGlyphGameId(game) ? (
          <GlyphSettingsPanel gameId={game} />
        ) : (
          <p className="stitch-settings-page__soon" role="status">
            Style settings for {title} are coming soon.
          </p>
        )}
      </main>
    </div>
  );
}
