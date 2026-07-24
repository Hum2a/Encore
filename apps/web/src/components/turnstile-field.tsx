import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: () => void;
        },
      ) => string;
      reset: (id?: string) => void;
    };
  }
}

type Props = {
  siteKey: string | null | undefined;
  onToken: (token: string | undefined) => void;
};

/** Renders Cloudflare Turnstile when site key is configured. */
export function TurnstileField({ siteKey, onToken }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!siteKey) {
      onToken(undefined);
      return;
    }
    const existing = document.querySelector('script[data-turnstile]');
    if (existing) {
      setReady(true);
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.dataset.turnstile = '1';
    s.onload = () => setReady(true);
    document.head.appendChild(s);
  }, [siteKey, onToken]);

  useEffect(() => {
    if (!ready || !siteKey || !ref.current || !window.turnstile) return;
    const id = window.turnstile.render(ref.current, {
      sitekey: siteKey,
      callback: (token) => onToken(token),
      'expired-callback': () => onToken(undefined),
    });
    return () => {
      try {
        window.turnstile?.reset(id);
      } catch {
        /* ignore */
      }
    };
  }, [ready, siteKey, onToken]);

  if (!siteKey) return null;
  return <div ref={ref} className="turnstile-field" />;
}
