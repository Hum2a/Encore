/** Human-readable sync status for the dex header (guest vs signed in). */
export function dexSyncStatusCopy(signedIn: boolean, lastSyncedAt: string | null): string {
  if (!signedIn) {
    return 'Guest mode: dex stats come from battles saved on this device. Sign in to merge history from your account.';
  }
  if (lastSyncedAt) {
    return `Signed in: finished battles sync to your account. Last synced ${formatSyncWhen(lastSyncedAt)}.`;
  }
  return 'Signed in: finished battles sync to your account when you play or return to Encore.';
}

function formatSyncWhen(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return iso.slice(0, 16);
  return when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
