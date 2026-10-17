import { test, expect } from '@playwright/test';

test('feedback keeps the form simple and attaches safe context', async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route('**/v1/auth/me', (route) =>
    route.fulfill({ json: { accountsEnabled: false, user: null, turnstileSiteKey: null } }),
  );
  await page.route('**/api/auth/get-session', (route) => route.fulfill({ json: null }));
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        sessionId: '11111111-1111-4111-8111-111111111111',
        createdAt: '2026-10-17T00:00:00.000Z',
        accountsEnabled: false,
      },
    }),
  );
  await page.route('**/v1/contact/tickets', async (route) => {
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, json: { ok: true, ticketNumber: 'FEAT-TEST12' } });
  });
  await page.goto('/?token=do-not-collect');
  await page.getByRole('button', { name: 'Feedback', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Help improve Encore' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Feature request', { exact: true }).check();
  await dialog.getByLabel('What would you like us to know?').fill('Please add a new puzzle.');
  await dialog.getByRole('button', { name: 'Send feedback' }).click();
  await expect(dialog.getByRole('status')).toContainText('FEAT-TEST12');
  expect(submitted?.kind).toBe('feature');
  expect(submitted?.body).toBe('Please add a new puzzle.');
  expect(submitted?.context).toMatchObject({ path: '/', online: true });
  expect(JSON.stringify(submitted)).not.toContain('do-not-collect');
  await dialog.getByRole('button', { name: 'Close feedback' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Feedback', exact: true })).toBeFocused();
});
