'use client';

import { useEffect, useState } from 'react';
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
import { formatINR } from '../lib/api';

export default function ForecastPanel({ forecast, onDraftPO, role }) {
  const [upliftPct, setUpliftPct] = useState(0);
  const [delayDays, setDelayDays] = useState(0);

  // Reset simulator when switching SKUs
  useEffect(() => {
    setUpliftPct(0);
    setDelayDays(0);
  }, [forecast?.sku]);

  if (!forecast) return null;

  const multiplier = 1 + upliftPct / 100;
  const simLeadTime = forecast.lead_time_days + delayDays;
  const simAvgDaily = +(forecast.avg_daily_demand * multiplier).toFixed(2);
  const simDaysSupply =
    simAvgDaily > 0 ? +(forecast.current_stock / simAvgDaily).toFixed(1) : 999;

  const targetStock = Math.ceil(simAvgDaily * (simLeadTime + 21) + forecast.safety_stock);
  const rawReorder = Math.max(0, targetStock - forecast.current_stock);
  const simReorderQty =
    upliftPct === 0 && delayDays === 0
      ? forecast.recommended_reorder_qty
      : rawReorder > 0 && (simDaysSupply <= simLeadTime || forecast.current_stock <= forecast.reorder_point)
      ? Math.ceil(rawReorder / 10) * 10
      : 0;
  const simReorderCost = +(simReorderQty * forecast.unit_cost).toFixed(2);

  // Bridge last historical point into forecast line so there is no visual gap
  const historyPoints = forecast.history.map((h, idx) => {
    const isLast = idx === forecast.history.length - 1;
    return {
      date: h.date.slice(5),
      actual: h.units_sold,
      predicted: isLast ? h.units_sold : null,
      range: isLast ? [h.units_sold, h.units_sold] : null,
    };
  });

  const forecastPoints = forecast.forecast.map((f) => ({
    date: f.date.slice(5),
    actual: null,
    predicted: +(f.predicted_units * multiplier).toFixed(1),
    range: [
      +(f.lower_bound * multiplier).toFixed(1),
      +(f.upper_bound * multiplier).toFixed(1),
    ],
  }));

  const chartData = [...historyPoints, ...forecastPoints];
  const canDraft = role === 'admin' || role === 'planner';
  const isSimulated = upliftPct !== 0 || delayDays !== 0;

  return (
    <section className="bg-[#0f1522] border border-slate-800 rounded-lg p-5 mb-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-slate-100">
              {forecast.sku} · {forecast.name}
            </h2>
            <span className="text-[11px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-2 py-0.5 rounded">
              {forecast.model_used}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 tabular-nums">
            {forecast.supplier_name} · {simLeadTime}d lead time · {simDaysSupply}d supply · 14d trend{' '}
            <span className={forecast.trend_pct >= 0 ? 'text-teal-400' : 'text-amber-400'}>
              {forecast.trend_pct >= 0 ? '+' : ''}
              {forecast.trend_pct}%
            </span>
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-500 inline-block" />
              Actual
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-teal-400 inline-block" />
              Forecast
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-teal-500/25 border border-teal-500/40 rounded-sm inline-block" />
              90% Band
            </span>
          </div>

          {simReorderQty > 0 && (
            <button
              disabled={!canDraft}
              title={!canDraft ? 'Planner or Admin role required' : ''}
              onClick={() =>
                onDraftPO(
                  forecast.sku,
                  simReorderQty,
                  isSimulated
                    ? `What-If (${upliftPct >= 0 ? '+' : ''}${upliftPct}% demand, +${delayDays}d delay)`
                    : forecast.reasons.join(' ')
                )
              }
              className="bg-teal-600 hover:bg-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium px-3 py-1.5 rounded-md transition tabular-nums"
            >
              Draft PO · {simReorderQty} units ({formatINR(simReorderCost)})
            </button>
          )}
        </div>
      </div>

      <div className="w-full h-56">
        <ResponsiveContainer>
          <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
            <XAxis dataKey="date" stroke="#64748b" fontSize={11} minTickGap={20} tickLine={false} />
            <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#090d16',
                border: '1px solid #1e293b',
                borderRadius: 6,
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="range"
              stroke="none"
              fill="#14b8a6"
              fillOpacity={0.14}
              name="90% Band"
            />
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#64748b"
              strokeWidth={1.75}
              dot={false}
              name="Actual Sales"
            />
            <Line
              type="monotone"
              dataKey="predicted"
              stroke="#14b8a6"
              strokeWidth={2}
              dot={false}
              name="Forecast"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* What-If Simulator Controls */}
      <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-300 leading-relaxed flex-1 min-w-[240px]">
          {forecast.reasons.join(' ')}
        </p>

        <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
          <label className="flex items-center gap-2 text-slate-400">
            <span>Demand</span>
            <input
              type="range"
              min={-20}
              max={50}
              step={5}
              value={upliftPct}
              onChange={(e) => setUpliftPct(Number(e.target.value))}
              className="w-20 accent-teal-500"
            />
            <span className="w-10 text-right text-slate-200">
              {upliftPct >= 0 ? '+' : ''}
              {upliftPct}%
            </span>
          </label>

          <label className="flex items-center gap-2 text-slate-400">
            <span>Delay</span>
            <input
              type="range"
              min={0}
              max={14}
              step={1}
              value={delayDays}
              onChange={(e) => setDelayDays(Number(e.target.value))}
              className="w-20 accent-teal-500"
            />
            <span className="w-8 text-right text-slate-200">+{delayDays}d</span>
          </label>

          {isSimulated && (
            <button
              onClick={() => {
                setUpliftPct(0);
                setDelayDays(0);
              }}
              className="text-[11px] text-slate-400 hover:text-slate-200 underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
