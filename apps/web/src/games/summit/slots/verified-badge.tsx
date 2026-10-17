import { isVerifiedSignal } from '../delight-helpers.js';

export interface VerifiedBadgeProps {
  /** Server re-sim status (`ok` / `mismatch` / …). Hidden unless verified. */
  status?: string | null | undefined;
  /** Explicit gate; when false/undefined the badge stays hidden (S07). */
  verified?: boolean | null | undefined;
}

/**
 * Player-visible "Verified" badge (S07). Renders nothing unless an existing
 * verify signal is already true - never enables server verify itself.
 */
export function VerifiedBadge({ status, verified }: VerifiedBadgeProps) {
  const show = verified === true || isVerifiedSignal(status);
  if (!show) return null;
  return (
    <span className="summit-delight-verified" title="Server-verified result">
      Verified
    </span>
  );
}
