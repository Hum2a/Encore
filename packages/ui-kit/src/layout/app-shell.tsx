import type { ReactNode } from 'react';

export interface AppShellProps {
  header?: ReactNode;
  board: ReactNode;
  sidebar?: ReactNode;
  bottomBar?: ReactNode;
}

/** Responsive shell: mobile single-column + bottom bar; desktop multi-pane. */
export function AppShell({ header, board, sidebar, bottomBar }: AppShellProps) {
  return (
    <div
      className="min-h-dvh flex flex-col bg-[var(--encore-bg)] text-[var(--encore-text)]"
      style={{ paddingTop: 'var(--encore-safe-top)', paddingBottom: 'var(--encore-safe-bottom)' }}
    >
      {header && (
        <header className="px-4 py-3 border-b border-[var(--encore-border)]">{header}</header>
      )}
      <div className="flex flex-1 flex-col lg:flex-row lg:items-start gap-4 p-4 max-w-6xl mx-auto w-full">
        <main className="flex flex-1 flex-col items-center justify-center min-w-0">{board}</main>
        {sidebar && (
          <aside className="hidden lg:block w-72 shrink-0 rounded-[var(--encore-radius)] border border-[var(--encore-border)] bg-[var(--encore-surface)] p-4">
            {sidebar}
          </aside>
        )}
      </div>
      {bottomBar && (
        <footer className="lg:hidden sticky bottom-0 border-t border-[var(--encore-border)] bg-[var(--encore-surface)] px-4 py-3 pb-[calc(0.75rem+var(--encore-safe-bottom))]">
          {bottomBar}
        </footer>
      )}
    </div>
  );
}

export function BottomBar({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 flex-wrap">{children}</div>;
}

export function SidePanel({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}
