import { afterEach, expect, it, vi } from 'vitest';
import { confirmPremiumCheckout, fetchEntitlement, startPremiumCheckout } from './billing-api.js';
afterEach(() => vi.unstubAllGlobals());
it('does not turn a failed access check into billing-disabled access', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 503 })),
  );
  await expect(fetchEntitlement()).rejects.toThrow('Could not check Premium access');
});
it('sends only the session id for server-side checkout confirmation', async () => {
  const fetch = vi.fn(async () => new Response(JSON.stringify({ entitled: true })));
  vi.stubGlobal('fetch', fetch);
  await confirmPremiumCheckout('cs_test_own');
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining('/checkout/confirm'),
    expect.objectContaining({
      method: 'POST',
      body: '{"sessionId":"cs_test_own"}',
      credentials: 'include',
    }),
  );
});
it('takes an existing subscriber to the portal instead of starting a second checkout', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 'ALREADY_SUBSCRIBED' }), { status: 409 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ url: 'https://billing.stripe.com/test' })),
      ),
  );
  expect(await startPremiumCheckout()).toBe('https://billing.stripe.com/test');
});
