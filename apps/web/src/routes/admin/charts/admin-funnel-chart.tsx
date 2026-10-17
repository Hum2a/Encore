import { useMemo, useRef } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AdminChartCard } from './admin-chart-card.js';
import { chartColors } from './chart-theme.js';

export type FunnelStep = {
  name: string;
  events: number;
  visitors: number;
  conversionFromPrev?: number | null;
  conversionFromFirst?: number | null;
};

export function AdminFunnelChart({
  title,
  caption,
  steps,
}: {
  title: string;
  caption?: string;
  steps: FunnelStep[];
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const colors = useMemo(() => chartColors(wrapRef.current), [steps]);
  if (!steps.some((s) => s.visitors > 0 || s.events > 0)) {
    return (
      <AdminChartCard title={title} {...(caption ? { caption } : {})}>
        <p className="admin-empty">No rows for this chart.</p>
      </AdminChartCard>
    );
  }

  return (
    <AdminChartCard title={title} {...(caption ? { caption } : {})}>
      <div
        ref={wrapRef}
        className="admin-chart-plot"
        style={{ height: Math.max(240, steps.length * 36) }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={steps}
            layout="vertical"
            margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
          >
            <CartesianGrid stroke={colors.border} strokeDasharray="3 3" />
            <XAxis
              type="number"
              tick={{ fill: colors.muted, fontSize: 11 }}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={120}
              tick={{ fill: colors.muted, fontSize: 11 }}
            />
            <Tooltip
              formatter={(value, name) => [value, name === 'visitors' ? 'Visitors' : String(name)]}
              contentStyle={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 6,
              }}
            />
            <Bar dataKey="visitors" name="Visitors" fill={colors.accent} radius={[0, 3, 3, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </AdminChartCard>
  );
}
