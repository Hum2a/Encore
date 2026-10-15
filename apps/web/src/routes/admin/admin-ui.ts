/** Shared formatting helpers for admin list/card layouts. */

export function formatWhen(iso: unknown, len = 19): string {
  if (iso == null) return '-';
  return String(iso).slice(0, len).replace('T', ' ');
}

export function initialFrom(label: string): string {
  const t = label.trim();
  if (!t) return '?';
  const letter = t[0];
  return letter ? letter.toUpperCase() : '?';
}

export function statusTone(status: string): 'ok' | 'fail' | 'warn' | null {
  const s = status.toLowerCase();
  if (
    s === 'completed' ||
    s === 'sent' ||
    s === 'pass' ||
    s === 'open' ||
    s === 'resolved' ||
    s === 'verified' ||
    s === 'ok' ||
    s === 'delivered'
  ) {
    return 'ok';
  }
  if (s === 'failed' || s === 'fail' || s === 'bounced' || s === 'closed' || s === 'error') {
    return 'fail';
  }
  if (
    s === 'started' ||
    s === 'pending' ||
    s === 'warn' ||
    s === 'new' ||
    s === 'in_progress' ||
    s === 'queued'
  ) {
    return 'warn';
  }
  return null;
}

export function statusBadgeClass(status: string): string {
  const tone = statusTone(status);
  return tone ? `admin-badge admin-badge--${tone}` : 'admin-badge';
}

export function roleBadgeClass(role: string): string {
  if (role === 'admin' || role === 'developer') {
    return `admin-badge admin-badge--role-${role}`;
  }
  return 'admin-badge';
}
