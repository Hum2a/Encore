import type { ReactNode } from 'react';

export function AdminChartCard({
  title,
  caption,
  children,
}: {
  title: string;
  caption?: string;
  children: ReactNode;
}) {
  return (
    <section className="admin-chart-card">
      <header className="admin-chart-card__header">
        <h3 className="admin-chart-card__title">{title}</h3>
        {caption ? <p className="admin-chart-card__caption">{caption}</p> : null}
      </header>
      <div className="admin-chart-card__body">{children}</div>
    </section>
  );
}
