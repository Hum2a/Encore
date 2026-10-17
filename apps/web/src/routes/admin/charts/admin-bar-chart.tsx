import { useMemo, useRef } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminChartCard } from './admin-chart-card.js';
import { chartColors, hasPositiveValues } from './chart-theme.js';

export function AdminBarChart({
  title,
  caption,
  data,
  categoryKey,
  series,
  layout = 'vertical',
  maxRows = 12,
}: {
  title: string;
  caption?: string;
  data: Record<string, unknown>[];
  categoryKey: string;
  series: { key: string; label: string }[];
  layout?: 'vertical' | 'horizontal';
  maxRows?: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const colors = useMemo(() => chartColors(wrapRef.current), [data]);
  const keys = series.map((s) => s.key);
  const rows = data.slice(0, maxRows);
  if (!rows.length || !hasPositiveValues(rows, keys)) {
    return (
      <AdminChartCard title={title} {...(caption ? { caption } : {})}>
        <p className="admin-empty">No rows for this chart.</p>
      </AdminChartCard>
    );
  }

  const horizontal = layout === 'horizontal';
  const height = Math.max(220, rows.length * (horizontal ? 28 : 18) + 60);

  return (
    <AdminChartCard title={title} {...(caption ? { caption } : {})}>
      <div ref={wrapRef} className="admin-chart-plot" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={{ top: 8, right: 12, left: 8, bottom: 8 }}
          >
            <CartesianGrid stroke={colors.border} strokeDasharray="3 3" />
            {horizontal ? (
              <>
                <XAxis
                  type="number"
                  tick={{ fill: colors.muted, fontSize: 11 }}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey={categoryKey}
                  width={96}
                  tick={{ fill: colors.muted, fontSize: 11 }}
                />
              </>
            ) : (
              <>
                <XAxis dataKey={categoryKey} tick={{ fill: colors.muted, fontSize: 11 }} />
                <YAxis tick={{ fill: colors.muted, fontSize: 11 }} allowDecimals={false} />
              </>
            )}
            <Tooltip
              contentStyle={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 6,
              }}
            />
            {series.length > 1 ? <Legend /> : null}
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={colors.series[i % colors.series.length] ?? colors.accent}
                radius={[3, 3, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </AdminChartCard>
  );
}
