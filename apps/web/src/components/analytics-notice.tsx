import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const KEY = 'encore_analytics_notice_dismissed';

/** Unintrusive essential-analytics notice (UK GDPR / legitimate interest). */
export function AnalyticsNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  return (
    <div className="analytics-notice encore-enter--soft" role="status">
      <p>
        Encore uses essential first-party analytics to understand visits and improve puzzles. No
        third-party ad trackers. <Link to="/privacy">Privacy</Link>
      </p>
      <button
        type="button"
        className="encore-focus-ring"
        onClick={() => {
          try {
            localStorage.setItem(KEY, '1');
          } catch {
            /* ignore */
          }
          setOpen(false);
        }}
      >
        Got it
      </button>
    </div>
  );
}
