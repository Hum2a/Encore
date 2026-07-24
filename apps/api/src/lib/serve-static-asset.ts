/**
 * Proxy Static Assets for `/assets/*` and reject SPA HTML fallbacks.
 * Missing hashed chunks must never return index.html (CDN would cache it as immutable).
 */
export async function serveStaticAsset(
  request: Request,
  assets: Fetcher | undefined,
): Promise<Response> {
  const notFound = () =>
    new Response('Not found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });

  if (!assets) return notFound();

  const res = await assets.fetch(request);
  const ct = res.headers.get('content-type') ?? '';
  if (!res.ok || ct.includes('text/html')) {
    return notFound();
  }
  return res;
}
