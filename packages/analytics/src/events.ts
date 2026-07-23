/** Canonical product analytics event names (v1). */
export const ANALYTICS_EVENT_NAMES = [
  'page.view',
  'page.hide',
  'ui.click',
  'ui.hover',
  'ui.scroll',
  'ui.idle',
  'tab.blur',
  'tab.focus',
  'auth.signup',
  'auth.verify_start',
  'auth.verify_ok',
  'auth.verify_fail',
  'auth.signin',
  'auth.signin_fail',
  'auth.magic_request',
  'auth.magic_ok',
  'auth.reset_request',
  'auth.reset_ok',
  'auth.claim',
  'play.start',
  'play.move_batch',
  'play.complete',
  'play.fail',
  'play.abandon',
  'catalogue.open',
  'settings.change',
  'share.view',
  'share.copy',
  'error.client',
  'error.api',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

export function isAnalyticsEventName(name: string): name is AnalyticsEventName {
  return (ANALYTICS_EVENT_NAMES as readonly string[]).includes(name);
}
