import { Navigate, useLocation } from 'react-router-dom';

/**
 * Time-boxed redirects after the Stitch/Quilt/Weave rename.
 * TODO(remove after 2026-08-24): drop legacy URL aliases.
 */
const LEGACY: Record<string, string> = {
  zip: 'stitch',
  patches: 'quilt',
  wend: 'weave',
};

export function LegacyGameRedirect() {
  const loc = useLocation();
  const parts = loc.pathname.split('/');
  const old = parts[1] ?? '';
  const next = LEGACY[old];
  if (!next) return <Navigate to="/" replace />;
  parts[1] = next;
  const target = `${parts.join('/')}${loc.search}${loc.hash}`;
  return <Navigate to={target} replace />;
}

export const LEGACY_GAME_SLUGS = Object.keys(LEGACY);
