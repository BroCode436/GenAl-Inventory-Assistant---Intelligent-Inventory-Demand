'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  DatabaseZap,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  createPurchaseOrder,
  fetchForecast,
  fetchInventory,
  fetchOverview,
  fetchPurchaseOrders,
  updatePurchaseOrderStatus,
  uploadCsvFile,
} from '../lib/api';
import ChatPanel from '../components/ChatPanel';
import ForecastPanel from '../components/ForecastPanel';

const STATUS_BADGES = {
  critical: 'bg-red-500/15 text-red-300 border-red-500/40',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  healthy: 'bg-green-500/15 text-green-300 border-green-500/40',
  overstock: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
};

export default function HomePage() {
  const [tab, setTab] = useState('dashboard');
  const [role, setRole] = useState('planner');
  const [horizon, setHorizon] = useState(14);
  const [statusFilter, setStatusFilter] = useState('all');

  const [overview, setOverview] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [selectedSku, setSelectedSku] = useState('SKU-101');
  const [forecast, setForecast] = useState(null);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [csvResult, setCsvResult] = useState(null);
  const [toast, setToast] = useState('');

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  async function loadAll() {
    try {
      const [ov, inv, pos] = await Promise.all([
        fetchOverview(horizon),
        fetchInventory(statusFilter, 'all', horizon),
        fetchPurchaseOrders(),
      ]);
      setOverview(ov);
      setInventory(inv.items || []);
      setPurchaseOrders(pos.items || []);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function loadSkuForecast(sku) {
    try {
      const fc = await fetchForecast(sku, horizon);
      setForecast(fc);
    } catch (err) {
      showToast(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, [horizon, statusFilter]);

  useEffect(() => {
    if (selectedSku) {
      loadSkuForecast(selectedSku);
    }
  }, [selectedSku, horizon]);

  async function handleDraftPO(sku, quantity, reason) {
    try {
      const po = await createPurchaseOrder(sku, quantity, reason, role);
      showToast(`Drafted PO #${po.id} for ${po.sku} (${po.quantity} units)`);
      loadAll();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handlePOStatus(id, status) {
    try {
      await updatePurchaseOrderStatus(id, status, role);
      showToast(`PO #${id} marked as ${status}`);
      loadAll();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadCsvFile(file, role);
      setCsvResult(res);
      showToast(`Ingested ${res.rows_ingested} rows (${res.rows_cleaned} cleaned)`);
      loadAll();
      if (selectedSku) loadSkuForecast(selectedSku);
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[240px_1fr_390px] min-h-screen">
      {/* Sidebar */}
      <aside className="bg-navy-900 border-r border-navy-700 p-5 flex flex-col gap-5">
        <div>
          <div className="text-[11px] font-bold tracking-wider uppercase text-teal-400">
            Team 14 · CA-2 Demo
          </div>
          <div className="text-lg font-bold text-white mt-1">GenAI Inventory</div>
        </div>

        <nav className="flex flex-col gap-1.5">
          <button
            onClick={() => setTab('dashboard')}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border transition ${
              tab === 'dashboard'
                ? 'bg-teal-500/15 border-teal-500/35 text-teal-400'
                : 'border-transparent text-slate-300 hover:bg-navy-800 hover:text-white'
            }`}
          >
            <TrendingUp size={17} />
            Demand &amp; Stock
          </button>

          <button
            onClick={() => setTab('orders')}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border transition ${
              tab === 'orders'
                ? 'bg-teal-500/15 border-teal-500/35 text-teal-400'
                : 'border-transparent text-slate-300 hover:bg-navy-800 hover:text-white'
            }`}
          >
            <ClipboardList size={17} />
            Purchase Orders ({purchaseOrders.length})
          </button>

          <button
            onClick={() => setTab('pipeline')}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border transition ${
              tab === 'pipeline'
                ? 'bg-teal-500/15 border-teal-500/35 text-teal-400'
                : 'border-transparent text-slate-300 hover:bg-navy-800 hover:text-white'
            }`}
          >
            <DatabaseZap size={17} />
            Data Pipeline (CSV)
          </button>
        </nav>

        <div className="mt-auto bg-navy-800 border border-navy-700 rounded-xl p-3">
          <label
            htmlFor="role-select"
            className="block text-[11px] uppercase tracking-wider text-slate-400 mb-1.5"
          >
            Role-Based Access (RBAC)
          </label>
          <select
            id="role-select"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full bg-navy-950 text-white border border-navy-700 rounded-md px-2.5 py-2 text-xs"
          >
            <option value="admin">Admin (Approve POs + Audit)</option>
            <option value="planner">Planner (Draft POs + Ingest)</option>
            <option value="viewer">Viewer (Read-Only)</option>
          </select>
        </div>
      </aside>

      {/* Main Content */}
      <main className="p-6 lg:p-7 overflow-y-auto xl:max-h-screen">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Intelligent Inventory &amp; Demand Planning
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              XGBoost time-series forecasting · Grounded GenAI tool-calling · RBAC enabled
            </p>
          </div>

          <div className="flex gap-2">
            {[14, 30].map((h) => (
              <button
                key={h}
                onClick={() => setHorizon(h)}
                className={`px-3 py-1.5 rounded-full text-xs border transition ${
                  horizon === h
                    ? 'bg-teal-600 border-teal-500 text-white font-semibold'
                    : 'bg-navy-800 border-navy-700 text-slate-300 hover:bg-navy-700'
                }`}
              >
                {h}-Day Horizon
              </button>
            ))}
          </div>
        </div>

        {overview && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
            <div className="bg-navy-900 border border-navy-700 rounded-xl p-4">
              <div className="text-xs text-slate-400 mb-1">Total Stock Value</div>
              <div className="text-2xl font-bold text-teal-400">
                ${overview.total_inventory_value.toLocaleString()}
              </div>
            </div>
            <div className="bg-navy-900 border border-navy-700 rounded-xl p-4">
              <div className="text-xs text-slate-400 mb-1">Critical Stockout Risk</div>
              <div className="text-2xl font-bold text-red-400">
                {overview.critical_count} SKUs
              </div>
            </div>
            <div className="bg-navy-900 border border-navy-700 rounded-xl p-4">
              <div className="text-xs text-slate-400 mb-1">Low-Stock Warnings</div>
              <div className="text-2xl font-bold text-amber-400">
                {overview.warning_count} SKUs
              </div>
            </div>
            <div className="bg-navy-900 border border-navy-700 rounded-xl p-4">
              <div className="text-xs text-slate-400 mb-1">Overstock Capital Tied</div>
              <div className="text-2xl font-bold text-white">
                ${overview.overstock_value.toLocaleString()}
              </div>
            </div>
          </div>
        )}

        {tab === 'dashboard' && (
          <>
            <ForecastPanel forecast={forecast} onDraftPO={handleDraftPO} role={role} />

            <div className="bg-navy-900 border border-navy-700 rounded-xl p-5">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Boxes size={17} className="text-teal-400" />
                  SKU Inventory &amp; Forecast Health
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'critical', 'warning', 'healthy', 'overstock'].map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1 rounded-full text-xs border transition ${
                        statusFilter === st
                          ? 'bg-teal-600 border-teal-500 text-white font-semibold'
                          : 'bg-navy-800 border-navy-700 text-slate-300 hover:bg-navy-700'
                      }`}
                    >
                      {st.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="text-slate-400 uppercase tracking-wider text-[11px] border-b border-navy-700">
                      <th className="py-2.5 px-2">SKU</th>
                      <th className="py-2.5 px-2">Product</th>
                      <th className="py-2.5 px-2">Stock</th>
                      <th className="py-2.5 px-2">Avg/Day</th>
                      <th className="py-2.5 px-2">{horizon}d Forecast</th>
                      <th className="py-2.5 px-2">Supply</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2">Reorder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.map((item) => (
                      <tr
                        key={item.sku}
                        onClick={() => setSelectedSku(item.sku)}
                        className={`border-b border-navy-700/60 cursor-pointer transition hover:bg-white/[0.03] ${
                          selectedSku === item.sku ? 'bg-teal-500/10' : ''
                        }`}
                      >
                        <td className="py-3 px-2 font-semibold text-white">{item.sku}</td>
                        <td className="py-3 px-2">
                          <div className="text-slate-100 font-medium">{item.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {item.category} · {item.warehouse}
                          </div>
                        </td>
                        <td className="py-3 px-2">{item.current_stock}</td>
                        <td className="py-3 px-2">{item.avg_daily_demand}</td>
                        <td className="py-3 px-2">{item.predicted_demand_total}</td>
                        <td className="py-3 px-2">{item.days_of_supply}d</td>
                        <td className="py-3 px-2">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase border ${
                              STATUS_BADGES[item.status] || ''
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          {item.recommended_reorder_qty > 0 ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDraftPO(
                                  item.sku,
                                  item.recommended_reorder_qty,
                                  item.reasons.join(' ')
                                );
                              }}
                              className="bg-navy-800 hover:bg-navy-700 border border-navy-700 text-slate-200 px-2.5 py-1 rounded-md text-xs transition"
                            >
                              Order {item.recommended_reorder_qty}
                            </button>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === 'orders' && (
          <div className="bg-navy-900 border border-navy-700 rounded-xl p-5">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
              <h3 className="text-base font-semibold text-white">
                Purchase Order Drafts &amp; Approvals
              </h3>
              <span className="text-xs text-slate-400">
                Planners &amp; Admins can draft · Only Admins can approve/cancel
              </span>
            </div>
            {purchaseOrders.length === 0 ? (
              <p className="text-xs text-slate-400">
                No purchase orders drafted yet. Click &quot;Order&quot; on any low-stock SKU or ask
                the assistant.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="text-slate-400 uppercase tracking-wider text-[11px] border-b border-navy-700">
                      <th className="py-2.5 px-2">ID</th>
                      <th className="py-2.5 px-2">SKU</th>
                      <th className="py-2.5 px-2">Qty</th>
                      <th className="py-2.5 px-2">Est. Cost</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2">Reason</th>
                      <th className="py-2.5 px-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseOrders.map((po) => (
                      <tr key={po.id} className="border-b border-navy-700/60">
                        <td className="py-3 px-2">#{po.id}</td>
                        <td className="py-3 px-2 font-semibold text-white">{po.sku}</td>
                        <td className="py-3 px-2">{po.quantity}</td>
                        <td className="py-3 px-2">${po.estimated_cost.toLocaleString()}</td>
                        <td className="py-3 px-2">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase border ${
                              po.status === 'approved'
                                ? STATUS_BADGES.healthy
                                : po.status === 'cancelled'
                                ? STATUS_BADGES.critical
                                : STATUS_BADGES.warning
                            }`}
                          >
                            {po.status}
                          </span>
                        </td>
                        <td className="py-3 px-2 max-w-xs text-slate-300">{po.reason}</td>
                        <td className="py-3 px-2">
                          {po.status === 'draft' && (
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => handlePOStatus(po.id, 'approved')}
                                className="bg-teal-600 hover:bg-teal-500 text-white px-2.5 py-1 rounded text-xs font-medium"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handlePOStatus(po.id, 'cancelled')}
                                className="bg-navy-800 hover:bg-navy-700 border border-navy-700 text-slate-200 px-2.5 py-1 rounded text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'pipeline' && (
          <div className="bg-navy-900 border border-navy-700 rounded-xl p-5">
            <h3 className="text-base font-semibold text-white mb-2">
              ERP / Sales CSV Ingestion &amp; Cleaning Pipeline
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              Upload a CSV with columns <code className="text-teal-400">sku, date, units_sold</code>{' '}
              (optional: <code className="text-teal-400">promo_flag, current_stock</code>). Missing
              or negative quantities are automatically cleaned using fallback rules, and unknown SKUs
              are safely skipped.
            </p>
            <label className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg cursor-pointer transition">
              <Upload size={15} />
              Upload Sales CSV
              <input type="file" accept=".csv" hidden onChange={handleCsvUpload} />
            </label>

            {csvResult && (
              <div className="mt-4 p-4 rounded-lg bg-navy-800 border border-navy-700 text-xs">
                <div>
                  <strong>Ingested:</strong> {csvResult.rows_ingested} ·{' '}
                  <strong>Cleaned (fallback):</strong> {csvResult.rows_cleaned} ·{' '}
                  <strong>Skipped:</strong> {csvResult.rows_skipped}
                </div>
                {csvResult.warnings?.length > 0 && (
                  <ul className="mt-2 list-disc list-inside text-amber-300 space-y-1">
                    {csvResult.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Right Chat Panel */}
      <ChatPanel role={role} onDraftPO={handleDraftPO} onRefresh={loadAll} />

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-navy-800 border border-teal-500 text-white px-4 py-2.5 rounded-xl text-xs shadow-2xl flex items-center gap-2 z-50">
          <AlertTriangle size={14} className="text-amber-400" />
          {toast}
        </div>
      )}
    </div>
  );
}
