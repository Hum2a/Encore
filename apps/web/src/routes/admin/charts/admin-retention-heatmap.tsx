import { useMemo } from 'react';
import { AdminChartCard } from './admin-chart-card.js';

export function AdminRetentionHeatmap({
  title,
  caption,
  cohorts,
}: {
  title: string;
  caption?: string;
  cohorts: Record<string, unknown>[];
}) {
  const { cohortIds, maxOffset, maxVisitors, matrix } = useMemo(() => {
    const rows = cohorts.map((r) => ({
      cohort: String(r.cohort ?? ''),
      day_offset: Number(r.day_offset ?? 0),
      visitors: Number(r.visitors ?? 0),
    }));
    const cohortIds = [...new Set(rows.map((r) => r.cohort))].sort();
    const maxOffset = Math.max(0, ...rows.map((r) => r.day_offset));
    const maxVisitors = Math.max(1, ...rows.map((r) => r.visitors));
    const matrix = new Map<string, number>();
    for (const r of rows) matrix.set(`${r.cohort}:${r.day_offset}`, r.visitors);
    return { cohortIds, maxOffset, maxVisitors, matrix };
  }, [cohorts]);

  if (!cohortIds.length) {
    return (
      <AdminChartCard title={title} {...(caption ? { caption } : {})}>
        <p className="admin-empty">No rows for this chart.</p>
      </AdminChartCard>
    );
  }

  const offsets = Array.from({ length: maxOffset + 1 }, (_, i) => i);

  return (
    <AdminChartCard title={title} {...(caption ? { caption } : {})}>
      <div
        className="admin-heatmap__grid"
        role="table"
        aria-label={title}
        style={{
          gridTemplateColumns: `minmax(6.5rem, auto) repeat(${offsets.length}, minmax(2rem, 1fr))`,
        }}
      >
        <div className="admin-heatmap__corner" />
        {offsets.map((d) => (
          <div key={d} className="admin-heatmap__colhead">
            D{d}
          </div>
        ))}
        {cohortIds.flatMap((c) => [
          <div key={`${c}-h`} className="admin-heatmap__rowhead admin-mono">
            {c}
          </div>,
          ...offsets.map((d) => {
            const v = matrix.get(`${c}:${d}`) ?? 0;
            const intensity = v / maxVisitors;
            return (
              <div
                key={`${c}-${d}`}
                className="admin-heatmap__cell"
                title={`${c} · D${d}: ${v}`}
                style={{
                  background:
                    v === 0
                      ? 'transparent'
                      : `color-mix(in srgb, var(--encore-focus, #0d9488) ${Math.round(intensity * 85)}%, var(--encore-surface))`,
                }}
              >
                {v > 0 ? v : ''}
              </div>
            );
          }),
        ])}
      </div>
    </AdminChartCard>
  );
}
