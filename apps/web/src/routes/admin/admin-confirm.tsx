import { useCallback, useState, type ReactNode } from 'react';

export type AdminConfirmRequest = {
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
};

type Pending = AdminConfirmRequest & { resolve: (ok: boolean) => void };

/** Staff confirm using the shared sheet, in place of window.confirm. */
export function useAdminConfirm(): {
  ask: (req: AdminConfirmRequest) => Promise<boolean>;
  sheet: ReactNode;
} {
  const [pending, setPending] = useState<Pending | null>(null);

  const ask = useCallback((req: AdminConfirmRequest) => {
    return new Promise<boolean>((resolve) => {
      setPending({ ...req, resolve });
    });
  }, []);

  function close(ok: boolean) {
    pending?.resolve(ok);
    setPending(null);
  }

  const sheet = pending ? (
    <div className="encore-sheet-backdrop admin-day-confirm" role="presentation">
      <div
        className="encore-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') close(false);
        }}
      >
        <h2 id="admin-confirm-title">{pending.title}</h2>
        <p>{pending.body}</p>
        <div className="encore-sheet__actions">
          <button
            type="button"
            className="encore-sheet__btn encore-focus-ring"
            onClick={() => close(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`encore-sheet__btn encore-sheet__btn--primary encore-focus-ring`}
            onClick={() => close(true)}
          >
            {pending.confirmLabel ?? (pending.danger ? 'Confirm' : 'Continue')}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { ask, sheet };
}
