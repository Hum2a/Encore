import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { bootstrapAnalytics } from '../lib/analytics.js';
import { startSessionKeepalive } from '../lib/session-keepalive.js';
import { AnalyticsNotice } from './analytics-notice.js';

/** Boots first-party analytics on every navigation; keeps BA sessions warm app-wide. */
export function AnalyticsRoot({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  useEffect(() => {
    bootstrapAnalytics(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  useEffect(() => startSessionKeepalive(), []);

  return (
    <>
      {children}
      <AnalyticsNotice />
    </>
  );
}
