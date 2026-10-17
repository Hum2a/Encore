import { useMemo, useRef } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminChartCard } from './admin-chart-card.js';
import { chartColors, hasPositiveValues } from './chart-theme.js';

export type SeriesDef = { key: string; label: string };

export function AdminLineChart({
  title,
  caption,
  data,
  xKey,
  series,
  area = false,
}: {
  title: string;
  caption?: string;
  data: Record<string, unknown>[];
  xKey: string;
  series: SeriesDef[];
  area?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const colors = useMemo(() => chartColors(wrapRef.current), [data]);
  const keys = series.map((s) => s.key);
  if (!data.length || !hasPositiveValues(data, keys)) {
    return (
      <AdminChartCard title={title} {...(caption ? { caption } : {})}>
        <p className="admin-empty">No rows for this chart.</p>
      </AdminChartCard>
    );
  }

  const Chart = area ? AreaChart : LineChart;

  return (
    <AdminChartCard title={title} {...(caption ? { caption } : {})}>
      <div ref={wrapRef} className="admin-chart-plot">
        <ResponsiveContainer width="100%" height={240}>
          <Chart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={colors.border} strokeDasharray="3 3" />
            <XAxis dataKey={xKey} tick={{ fill: colors.muted, fontSize: 11 }} />
            <YAxis tick={{ fill: colors.muted, fontSize: 11 }} allowDecimals={false} />
            <Tooltip
              contentStyle={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 6,
              }}
            />
            <Legend />
            {series.map((s, i) => {
              const color = colors.series[i % colors.series.length] ?? colors.accent;
              return area ? (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={color}
                  fill={color}
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              ) : (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={color}
                  strokeWidth={2}
                  dot={false}
                />
              );
            })}
          </Chart>
        </ResponsiveContainer>
      </div>
    </AdminChartCard>
  );
}
