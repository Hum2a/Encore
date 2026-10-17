import { useMemo, useRef } from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AdminChartCard } from './admin-chart-card.js';
import { chartColors } from './chart-theme.js';

export function AdminPieChart({
  title,
  caption,
  data,
  nameKey,
  valueKey,
}: {
  title: string;
  caption?: string;
  data: Record<string, unknown>[];
  nameKey: string;
  valueKey: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const colors = useMemo(() => chartColors(wrapRef.current), [data]);
  const rows = data
    .map((r) => ({
      name: String(r[nameKey] ?? ''),
      value: Number(r[valueKey] ?? 0),
    }))
    .filter((r) => r.value > 0);
  if (!rows.length) {
    return (
      <AdminChartCard title={title} {...(caption ? { caption } : {})}>
        <p className="admin-empty">No rows for this chart.</p>
      </AdminChartCard>
    );
  }

  return (
    <AdminChartCard title={title} {...(caption ? { caption } : {})}>
      <div ref={wrapRef} className="admin-chart-plot">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={80}
              label
            >
              {rows.map((_, i) => (
                <Cell key={i} fill={colors.series[i % colors.series.length] ?? colors.accent} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 6,
              }}
            />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </AdminChartCard>
  );
}
