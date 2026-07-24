import { Link } from 'react-router-dom';

/** Closed-beta deep-link placeholder. */
export function BetaLockedNotice() {
  return (
    <div className="p-8 space-y-3 encore-enter--soft">
      <p>This game is in closed beta.</p>
      <Link to="/" className="text-[var(--encore-accent)] underline encore-focus-ring">
        Back to Encore
      </Link>
    </div>
  );
}
