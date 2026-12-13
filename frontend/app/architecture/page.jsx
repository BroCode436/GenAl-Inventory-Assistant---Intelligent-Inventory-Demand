'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  ChevronRight,
  Cpu,
  Database,
  Globe,
  Layers,
  Play,
  RotateCcw,
  Server,
  ShieldCheck,
} from 'lucide-react';

const NODES = [
  {
    id: 'frontend',
    step: 1,
    layer: 'Presentation Layer',
    title: 'Next.js 15 + Tailwind UI',
    tech: 'App Router · Recharts · React Markdown',
    icon: Globe,
    accent: 'text-teal-400 border-teal-500/40 bg-teal-500/10',
    files: [
      'frontend/app/page.jsx (Landing)',
      'frontend/app/login/page.jsx (Auth & Role Selection)',
      'frontend/app/dashboard/page.jsx (Operations Console)',
      'frontend/components/ForecastPanel.jsx',
      'frontend/components/ChatPanel.jsx',
    ],
    summary:
      'Delivers a three-surface experience: an editorial landing page, a split-screen multi-user login & role-assignment page, and a live operations console with INR (₹) and IST localization.',
    inputs: 'User clicks, SKU selections, What-If slider changes, CSV files, and natural-language chat prompts.',
    processing:
      'Proxies /api/* requests via Next.js rewrites to FastAPI on Render, renders 90% confidence forecast bands with Recharts, and formats GFM Markdown tool responses.',
    outputs: 'Interactive demand charts, real-time What-If PO calculations, CSV exports, supplier email modals, and grounded chat answers.',
    talkingPoint:
      'Notice how the UI separates role selection onto /login—once signed in, the dashboard locks permissions to the authenticated session.',
  },
  {
    id: 'api',
    step: 2,
    layer: 'API & Security Gateway',
    title: 'FastAPI + RBAC Middleware',
    tech: 'Python 3.13 · Uvicorn · Pydantic',
    icon: Server,
    accent: 'text-sky-400 border-sky-500/40 bg-sky-500/10',
    files: ['backend/app/main.py', 'backend/app/config.py'],
    summary:
      'Acts as the single entry point for all frontend requests, validating payloads with Pydantic schemas and enforcing role-based permissions before any data or AI tool runs.',
    inputs: 'HTTP requests with JSON bodies, CSV multipart uploads, and X-User-Role / X-Groq-Api-Key headers.',
    processing:
      'Checks ROLE_PERMISSIONS (admin, planner, viewer) on sensitive routes like PO drafting, PO approval, CSV ingestion, and Audit Log access.',
    outputs: 'Structured JSON responses or HTTP 403 Forbidden blocks with every critical action recorded to AuditLog.',
    talkingPoint:
      'Every endpoint checks permissions server-side—a Viewer cannot bypass the UI to draft or approve a purchase order.',
  },
  {
    id: 'pipeline',
    step: 3,
    layer: 'Data & Storage Layer',
    title: 'Data Pipeline & SQLAlchemy DB',
    tech: 'SQLite / PostgreSQL · Pandas · PBKDF2',
    icon: Database,
    accent: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
    files: ['backend/app/database.py', 'backend/app/pipeline.py'],
    summary:
      'Manages relational tables (Supplier, Product, SalesHistory, PurchaseOrderDraft, AuditLog, User) with IST timestamps, 150-day seeded history, and defensive CSV cleaning.',
    inputs: 'Uploaded ERP/sales CSV files (sku, date, units_sold) and user credentials.',
    processing:
      'Validates required columns, imputes negative or malformed quantities to 0, skips unknown SKUs safely, and hashes passwords with PBKDF2-HMAC-SHA256.',
    outputs: 'Clean, validated time-series records and an immutable IST audit trail.',
    talkingPoint:
      'Poor or missing data is mitigated automatically—bad rows are cleaned with fallback rules and logged rather than crashing the forecast.',
  },
  {
    id: 'ml',
    step: 4,
    layer: 'Predictive ML Layer',
    title: 'Time-Series Forecasting Engine',
    tech: 'scikit-learn HistGradientBoosting · NumPy',
    icon: Cpu,
    accent: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10',
    files: ['backend/app/forecasting.py'],
    summary:
      'Predicts 14-day or 30-day SKU demand using tree-based regression over engineered calendar, lag, and rolling features—with a statistical fallback for short histories.',
    inputs: 'Historical daily units_sold, promo flags, current stock, safety stock, and supplier lead time.',
    processing:
      'Builds 11 features (day-of-week, lag_1/7/14, rolling 7/14/30d means, trend index), runs recursive multi-step forecasting, and computes 90% confidence intervals.',
    outputs: 'Daily forecast curve, days of supply, dynamic reorder point, MOQ-aligned PO quantity, and plain-English drivers.',
    talkingPoint:
      'We separate math from language: the ML model computes exact demand and safety buffers before the LLM ever sees the numbers.',
  },
  {
    id: 'rag',
    step: 5,
    layer: 'Retrieval & Tool Layer',
    title: 'TF-IDF RAG & Tool Router',
    tech: 'TfidfVectorizer · Cosine Similarity · 6 Tools',
    icon: Layers,
    accent: 'text-purple-400 border-purple-500/40 bg-purple-500/10',
    files: ['backend/app/rag.py', 'backend/app/assistant.py'],
    summary:
      'Indexes supplier contracts, product notes, and inventory policies in memory and exposes 6 deterministic database/ML tools for the LLM to call.',
    inputs: 'Natural-language queries from the user or tool arguments chosen by the LLM.',
    processing:
      'Vectorizes company docs with TfidfVectorizer for top-k policy retrieval and executes live tools (get_reorder_alerts, get_product_forecast, draft_purchase_order, etc.).',
    outputs: 'Verified JSON tool outputs, policy citations, and one-click UI action suggestions.',
    talkingPoint:
      'Because tools query live SQL and ML outputs at request time, the assistant always reflects newly uploaded CSVs or approved POs.',
  },
  {
    id: 'llm',
    step: 6,
    layer: 'Generative AI Layer',
    title: 'Groq LLM + Grounded Fallback',
    tech: 'openai/gpt-oss-120b · Multi-Turn Tool Loop',
    icon: Bot,
    accent: 'text-teal-400 border-teal-500/40 bg-teal-500/10',
    files: ['backend/app/assistant.py'],
    summary:
      'Orchestrates up to 4 rounds of OpenAI-compatible function calling on Groq to explain forecasts, draft Daily Briefs, and write supplier restock emails.',
    inputs: 'System instructions, last 8 conversation turns, and live JSON tool results.',
    processing:
      'Groq selects which tools to invoke, inspects the returned database/ML numbers, and synthesizes concise INR/IST Markdown—falling back to grounded_local if offline.',
    outputs: 'Explainable natural-language recommendations with visible tool-trace badges and zero hallucinated stock figures.',
    talkingPoint:
      'Hallucinations are mitigated by architecture: the LLM cannot answer stock questions without calling a live database or forecast tool first.',
  },
];

const SEQUENCE_STEPS = [
  'User asks: "Which SKUs are at critical risk?" in ChatPanel.',
  'Next.js rewrites /api/chat to FastAPI with X-User-Role header.',
  'FastAPI passes conversation history + 6 TOOL_SCHEMAS to Groq (openai/gpt-oss-120b).',
  'Groq returns a tool_call for get_reorder_alerts().',
  'Backend runs HistGradientBoosting forecasts across all 10 SKUs and returns JSON.',
  'Groq synthesizes the INR/IST Markdown answer; UI renders it with tool badges & Draft PO buttons.',
];

const RBAC_MATRIX = [
  { capability: 'View Dashboard, KPIs & Forecasts', admin: true, planner: true, viewer: true },
  { capability: 'Ask GenAI Assistant & Daily Brief', admin: true, planner: true, viewer: true },
  { capability: 'Upload & Clean Sales CSVs', admin: true, planner: true, viewer: false },
  { capability: 'Draft Purchase Orders (UI / Chat)', admin: true, planner: true, viewer: false },
  { capability: 'Approve or Cancel Purchase Orders', admin: true, planner: false, viewer: false },
  { capability: 'Inspect RBAC Audit Log', admin: true, planner: false, viewer: false },
];

export default function ArchitecturePage() {
  const [selectedId, setSelectedId] = useState('frontend');
  const activeNode = NODES.find((n) => n.id === selectedId) || NODES[0];
  const ActiveIcon = activeNode.icon;

  function handleNextStep() {
    const idx = NODES.findIndex((n) => n.id === selectedId);
    const next = NODES[(idx + 1) % NODES.length];
    setSelectedId(next.id);
  }

  return (
    <div className="min-h-screen bg-[#070b13] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070b13]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition"
            >
              <ArrowLeft size={14} />
              Home
            </Link>
            <span className="text-slate-700">/</span>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-sm bg-teal-400" />
              <span className="text-sm font-semibold text-white">System Architecture</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleNextStep}
              className="inline-flex items-center gap-1.5 bg-[#0d1320] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium px-3 py-1.5 rounded-md transition"
            >
              <Play size={12} className="text-teal-400" />
              Step {activeNode.step} / {NODES.length} · Next Layer
            </button>
            <button
              onClick={() => setSelectedId('frontend')}
              title="Reset walkthrough"
              className="p-1.5 rounded-md bg-[#0d1320] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition"
            >
              <RotateCcw size={13} />
            </button>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium px-3.5 py-1.5 rounded-md transition"
            >
              Open Console
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 w-full space-y-8">
        {/* Title */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-white">
              End-to-End Architecture &amp; Grounded AI Pipeline
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Click any layer below—or use &quot;Next Layer&quot;—to walk through how user
              requests flow from Next.js through FastAPI RBAC, SQLAlchemy, ML forecasting, and
              Groq tool-calling.
            </p>
          </div>
          <div className="text-[11px] font-mono text-slate-400 bg-[#0d1320] border border-slate-800 px-3 py-1.5 rounded-md">
            Vercel (Next.js) → Render (FastAPI) → Groq API
          </div>
        </div>

        {/* Interactive 6-Node Architecture Flow */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {NODES.map((node, idx) => {
            const Icon = node.icon;
            const isActive = node.id === selectedId;
            return (
              <button
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                className={`text-left rounded-xl p-4 border transition relative flex flex-col justify-between min-h-[152px] ${
                  isActive
                    ? 'bg-[#111a2d] border-teal-500/60 shadow-lg shadow-teal-950/30'
                    : 'bg-[#0d1320] border-slate-800/90 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`p-2 rounded-lg border ${node.accent}`}>
                      <Icon size={15} />
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      0{node.step}
                    </span>
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    {node.layer}
                  </div>
                  <div className="text-xs font-semibold text-white mt-0.5 leading-snug">
                    {node.title}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
                  <span className="truncate pr-1">{node.tech}</span>
                  {idx < NODES.length - 1 && (
                    <ChevronRight size={12} className="text-slate-600 shrink-0" />
                  )}
                </div>
              </button>
            );
          })}
        </section>

        {/* Detailed Layer Inspector (for Video Narration) */}
        <section className="bg-[#0d1320] border border-slate-800 rounded-xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800/90">
            <div className="flex items-center gap-3.5">
              <div className={`p-3 rounded-xl border ${activeNode.accent}`}>
                <ActiveIcon size={20} />
              </div>
              <div>
                <div className="text-[11px] font-mono text-amber-400">
                  STEP 0{activeNode.step} · {activeNode.layer.toUpperCase()}
                </div>
                <h2 className="text-lg font-semibold text-white mt-0.5">
                  {activeNode.title}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activeNode.files.map((f) => (
                <span
                  key={f}
                  className="text-[11px] font-mono bg-[#070b13] border border-slate-800 text-teal-300 px-2.5 py-1 rounded-md"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-5">
            <div className="lg:col-span-2 space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider mb-1.5">
                  Role in System
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">{activeNode.summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-[#070b13] border border-slate-800/90 rounded-lg p-3.5">
                  <div className="text-[11px] font-semibold text-slate-400 mb-1">Inputs</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{activeNode.inputs}</p>
                </div>
                <div className="bg-[#070b13] border border-slate-800/90 rounded-lg p-3.5">
                  <div className="text-[11px] font-semibold text-teal-400 mb-1">Processing</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{activeNode.processing}</p>
                </div>
                <div className="bg-[#070b13] border border-slate-800/90 rounded-lg p-3.5">
                  <div className="text-[11px] font-semibold text-amber-400 mb-1">Outputs</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{activeNode.outputs}</p>
                </div>
              </div>
            </div>

            <div className="bg-[#070b13] border border-teal-500/30 rounded-lg p-4 flex flex-col justify-between">
              <div>
                <div className="text-[11px] font-mono text-teal-400 uppercase tracking-wider mb-2">
                  Key Design Decision
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {activeNode.talkingPoint}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 flex justify-between items-center text-[11px] text-slate-400">
                <span>Layer {activeNode.step} of {NODES.length}</span>
                <button
                  onClick={handleNextStep}
                  className="text-teal-400 hover:text-teal-300 font-medium inline-flex items-center gap-1"
                >
                  Next layer <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Grid: Live Request Sequence + RBAC Matrix */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Request Sequence */}
          <div className="bg-[#0d1320] border border-slate-800/90 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4">
              Grounded Tool-Calling Request Flow
            </h3>
            <ol className="space-y-2.5">
              {SEQUENCE_STEPS.map((text, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 bg-[#070b13] border border-slate-800/80 rounded-lg p-3 text-xs text-slate-300"
                >
                  <span className="font-mono text-[11px] text-teal-400 bg-teal-500/10 border border-teal-500/30 px-2 py-0.5 rounded shrink-0">
                    0{i + 1}
                  </span>
                  <span className="leading-relaxed">{text}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* RBAC Matrix */}
          <div className="bg-[#0d1320] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <ShieldCheck size={16} className="text-amber-400" />
                Role-Based Access Control (RBAC)
              </h3>
              <span className="text-[11px] text-slate-400">Enforced on /login &amp; FastAPI</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                    <th className="py-2.5 px-2 font-medium">Capability</th>
                    <th className="py-2.5 px-2 font-medium text-center text-amber-300">Admin</th>
                    <th className="py-2.5 px-2 font-medium text-center text-teal-300">Planner</th>
                    <th className="py-2.5 px-2 font-medium text-center text-slate-300">Viewer</th>
                  </tr>
                </thead>
                <tbody>
                  {RBAC_MATRIX.map((row) => (
                    <tr key={row.capability} className="border-b border-slate-800/60">
                      <td className="py-2.5 px-2 text-slate-200">{row.capability}</td>
                      {[row.admin, row.planner, row.viewer].map((allowed, idx) => (
                        <td key={idx} className="py-2.5 px-2 text-center font-mono">
                          {allowed ? (
                            <span className="text-emerald-400">Yes</span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
