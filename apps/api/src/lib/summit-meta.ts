/**
 * Summit pages share the SPA's index.html; crawlers do not run JS, so the
 * Worker serves `/summit` routes with Summit's title, description and social
 * card (section 11, "per-challenge meta and OG image"). Files under /summit/
 * (sprites, the card itself) pass straight through to static assets.
 */
export const SUMMIT_META = {
  title: 'Summit - a daily Pokémon battle | Encore',
  description:
    'One Pokémon battle a day on Encore. Everyone gets the same six. Read the matchups, pick a lead and try to beat Red at the summit.',
  image: '/summit/og-summit.png',
} as const;

const escape = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** True for page routes (`/summit`, `/summit/practice`, ...), false for files. */
export function isSummitPage(pathname: string): boolean {
  if (pathname !== '/summit' && !pathname.startsWith('/summit/')) return false;
  const last = pathname.split('/').pop() ?? '';
  return !last.includes('.');
}

function setMeta(html: string, attr: 'name' | 'property', key: string, content: string): string {
  const tag = new RegExp(`<meta\\s+${attr}="${key}"[^>]*>`, 'i');
  const replacement = `<meta ${attr}="${key}" content="${escape(content)}" />`;
  return tag.test(html)
    ? html.replace(tag, replacement)
    : html.replace('</head>', `    ${replacement}\n  </head>`);
}

/** index.html with Summit's title, description and Open Graph / Twitter card. */
export function withSummitMeta(html: string, origin: string): string {
  const image = `${origin}${SUMMIT_META.image}`;
  let out = html.replace(/<title>[^<]*<\/title>/i, `<title>${escape(SUMMIT_META.title)}</title>`);
  out = setMeta(out, 'name', 'description', SUMMIT_META.description);
  out = setMeta(out, 'property', 'og:title', SUMMIT_META.title);
  out = setMeta(out, 'property', 'og:description', SUMMIT_META.description);
  out = setMeta(out, 'property', 'og:image', image);
  out = setMeta(out, 'property', 'og:url', `${origin}/summit`);
  out = setMeta(out, 'name', 'twitter:image', image);
  return out;
}

/** Serve a /summit request: pages get the rewritten shell, files pass through. */
export async function serveSummit(
  request: Request,
  assets: Fetcher | undefined,
): Promise<Response> {
  if (!assets) return new Response('Not found', { status: 404 });
  const url = new URL(request.url);
  if (!isSummitPage(url.pathname)) return assets.fetch(request);
  // `/` is the SPA shell (asking for /index.html can redirect to /).
  const shell = await assets.fetch(new Request(new URL('/', url), request));
  if (!shell.ok || !(shell.headers.get('content-type') ?? '').includes('text/html')) return shell;
  const headers = new Headers(shell.headers);
  headers.delete('content-length');
  return new Response(withSummitMeta(await shell.text(), url.origin), {
    status: 200,
    headers,
  });
}
