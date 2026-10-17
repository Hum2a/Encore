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
          'error-callback'?: () => void;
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

const EXPIRED_COPY = 'The check expired. Reset it and try again.';

/** Renders Cloudflare Turnstile when site key is configured. */
export function TurnstileField({ siteKey, onToken }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);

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
      callback: (token) => {
        setExpired(false);
        onToken(token);
      },
      'expired-callback': () => {
        onToken(undefined);
        setExpired(true);
      },
      'error-callback': () => {
        onToken(undefined);
        setExpired(true);
      },
    });
    widgetId.current = id;
    return () => {
      widgetId.current = undefined;
      try {
        window.turnstile?.reset(id);
      } catch {
        /* ignore */
      }
    };
  }, [ready, siteKey, onToken]);

  function onReset() {
    setExpired(false);
    onToken(undefined);
    try {
      window.turnstile?.reset(widgetId.current);
    } catch {
      /* ignore */
    }
  }

  if (!siteKey) return null;
  return (
    <div className="turnstile-field">
      <div ref={ref} />
      {expired ? (
        <>
          <p className="auth-page__error" role="alert">
            {EXPIRED_COPY}
          </p>
          <button
            type="button"
            className="auth-page__secondary encore-focus-ring"
            onClick={onReset}
          >
            Reset check
          </button>
        </>
      ) : null}
    </div>
  );
}
