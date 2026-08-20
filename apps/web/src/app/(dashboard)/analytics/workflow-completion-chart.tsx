'use client';

import type { WorkflowCompletionRateDto } from '@opsflow/shared';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type WorkflowCompletionChartProps = {
  data: WorkflowCompletionRateDto;
};

export function WorkflowCompletionChart({ data }: WorkflowCompletionChartProps) {
  const chartData = data.points.map((p) => ({
    date: p.date.slice(5),
    ratePct: Math.round(p.rate * 1000) / 10,
    started: p.started,
    completed: p.completed,
  }));

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 12 }}
          />
          <Tooltip
            formatter={(value, name) => {
              if (name === 'ratePct' && typeof value === 'number') {
                return [`${value}%`, 'Completion rate'];
              }
              return [String(value ?? ''), String(name)];
            }}
            labelFormatter={(label) => `Date: ${label}`}
          />
          <Line
            type="monotone"
            dataKey="ratePct"
            stroke="#C5A059"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <p className="mt-2 text-sm text-opsflow-text-secondary">
        Period summary: {data.summary.completed} approved of {data.summary.started}{' '}
        started (
        {Math.round(data.summary.rate * 1000) / 10}
        % overall)
      </p>
    </div>
  );
}
