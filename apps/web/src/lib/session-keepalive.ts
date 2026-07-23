import { apiUrl } from './session.js';

let timer: number | null = null;

/** Ping /v1/auth/me while visible so 5m BA sessions rotate via updateAge. */
export function startSessionKeepalive(): () => void {
  const tick = () => {
    if (document.visibilityState !== 'visible') return;
    void fetch(`${apiUrl}/v1/auth/me`, { credentials: 'include' }).catch(() => undefined);
  };
  tick();
  timer = window.setInterval(tick, 60_000);
  const onVis = () => {
    if (document.visibilityState === 'visible') tick();
  };
  document.addEventListener('visibilitychange', onVis);
  return () => {
    if (timer != null) window.clearInterval(timer);
    timer = null;
    document.removeEventListener('visibilitychange', onVis);
  };
}
