'use client';

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function ForecastPanel({ forecast, onDraftPO, role }) {
  if (!forecast) return null;

  const chartData = [
    ...forecast.history.map((h) => ({
      date: h.date.slice(5),
      actual: h.units_sold,
      predicted: null,
      range: null,
    })),
    ...forecast.forecast.map((f) => ({
      date: f.date.slice(5),
      actual: null,
      predicted: f.predicted_units,
      range: [f.lower_bound, f.upper_bound],
    })),
  ];

  const canDraft = role === 'admin' || role === 'planner';

  return (
    <div className="bg-navy-900 border border-navy-700 rounded-xl p-5 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-white">
            {forecast.sku} — {forecast.name}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Model: <span className="text-teal-400 font-medium">{forecast.model_used}</span> · Supplier:{' '}
            {forecast.supplier_name} ({forecast.lead_time_days}d lead time) · Trend:{' '}
            <span className={forecast.trend_pct >= 0 ? 'text-teal-400' : 'text-amber-400'}>
              {forecast.trend_pct >= 0 ? '+' : ''}
              {forecast.trend_pct}%
            </span>
          </p>
        </div>

        {forecast.recommended_reorder_qty > 0 && (
          <button
            disabled={!canDraft}
            title={!canDraft ? 'Switch role to Planner or Admin to draft POs' : ''}
            onClick={() =>
              onDraftPO(
                forecast.sku,
                forecast.recommended_reorder_qty,
                forecast.reasons.join(' ')
              )
            }
            className="bg-teal-600 hover:bg-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition"
          >
            Draft PO ({forecast.recommended_reorder_qty} units · $
            {forecast.estimated_reorder_cost.toLocaleString()})
          </button>
        )}
      </div>

      <div className="w-full h-64">
        <ResponsiveContainer>
          <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#223552" />
            <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} minTickGap={18} />
            <YAxis stroke="#94a3b8" fontSize={11} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#111c2d',
                border: '1px solid #223552',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="range"
              stroke="none"
              fill="#14b8a6"
              fillOpacity={0.18}
              name="Confidence Band"
            />
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#94a3b8"
              strokeWidth={2}
              dot={false}
              name="Historical Sales"
            />
            <Line
              type="monotone"
              dataKey="predicted"
              stroke="#14b8a6"
              strokeWidth={2.5}
              dot={false}
              name="XGBoost Forecast"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 text-xs text-slate-300 leading-relaxed">
        <span className="font-semibold text-amber-400">Explainable Drivers: </span>
        {forecast.reasons.join(' ')}
      </div>
    </div>
  );
}
