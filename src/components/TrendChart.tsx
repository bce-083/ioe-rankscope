'use client';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const COLORS = ['#6b95ff', '#f2c14e', '#34d399', '#f472b6', '#a78bfa', '#fb923c'];

export interface TrendPoint { year: number; [series: string]: number | null }

export function TrendChart({ data, series, height = 300 }: { data: TrendPoint[]; series: string[]; height?: number }) {
  if (!data.length || !series.length) return <p className="text-sm text-slate-400">No data to chart.</p>;
  return (
    <div style={{ width: '100%', height }} role="img" aria-label="Historical cutoff trend chart">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.08)" />
          <XAxis dataKey="year" stroke="#94a3b8" tickFormatter={(v) => `${v} B.S.`} />
          <YAxis stroke="#94a3b8" reversed={false} label={{ value: 'Rank (lower = better)', angle: -90, position: 'insideLeft', fill: '#94a3b8', fontSize: 12 }} />
          <Tooltip contentStyle={{ background: '#111833', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12 }} />
          <Legend />
          {series.map((s, i) => (
            <Line key={s} type="monotone" dataKey={s} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 4 }} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
