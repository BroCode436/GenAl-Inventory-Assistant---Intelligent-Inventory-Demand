'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Cpu,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';

const STEPS = [
  {
    id: 'data',
    num: '01',
    title: 'Sales & CSVs',
    sub: '150-day history + uploads',
    icon: FileSpreadsheet,
    color: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    explain: 'Everything starts with past sales, stock levels, and supplier lead times—either seeded automatically or uploaded via CSV.',
  },
  {
    id: 'db',
    num: '02',
    title: 'Clean & Store',
    sub: 'SQLite / Postgres DB',
    icon: Database,
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    explain: 'Bad or negative CSV numbers are cleaned to 0 automatically, and every product, order, and user action is saved with IST timestamps.',
  },
  {
    id: 'ml',
    num: '03',
    title: 'ML Forecaster',
    sub: 'Predicts 14d / 30d demand',
    icon: Cpu,
    color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    explain: 'A machine-learning model learns weekly patterns and trends per SKU to predict future demand and flag stockout or overstock risks.',
  },
  {
    id: 'ai',
    num: '04',
    title: 'Groq AI Brain',
    sub: 'Reads live data + docs',
    icon: Bot,
    color: 'border-teal-500/40 bg-teal-500/10 text-teal-300',
    explain: 'Instead of guessing, the AI calls live database and ML tools first, then explains what to reorder in plain English and Indian Rupees (₹).',
  },
  {
    id: 'ui',
    num: '05',
    title: 'You (Dashboard)',
    sub: 'Charts, POs & Chat',
    icon: LayoutDashboard,
    color: 'border-purple-500/40 bg-purple-500/10 text-purple-300',
    explain: 'Planners inspect charts, test What-If demand sliders, chat with the assistant, and draft or approve supplier purchase orders.',
  },
];

export default function ArchitectureBoardPage() {
  const [active, setActive] = useState('ai');
  const current = STEPS.find((s) => s.id === active) || STEPS[3];

  return (
    <div
      className="h-screen w-screen overflow-hidden bg-[#070b13] text-slate-100 flex flex-col justify-between p-5 lg:p-7"
      style={{
        backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
        backgroundSize: '22px 22px',
      }}
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white bg-[#0d1320] border border-slate-800 px-3 py-1.5 rounded-md transition"
          >
            <ArrowLeft size={13} />
            Home
          </Link>
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-white leading-tight">
              How GenAI Inventory Assistant Works
            </h1>
            <p className="text-[11px] text-slate-400">
              From raw sales data to grounded AI decisions in 5 steps
            </p>
          </div>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium px-3.5 py-1.5 rounded-md transition"
        >
          Open Console
          <ArrowRight size={13} />
        </Link>
      </header>

      {/* Main Board: 5-Step Left-to-Right Pipeline with Arrows */}
      <section className="flex-1 flex flex-col justify-center gap-5 my-3 min-h-0">
        <div className="bg-[#0d1320]/90 border border-slate-800 rounded-2xl p-5 lg:p-6 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-wider text-teal-400 mb-4">
            Core Pipeline (Click any box to spotlight)
          </div>

          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isSelected = step.id === active;
              return (
                <div key={step.id} className="flex items-center flex-1 min-w-0 gap-2.5">
                  <button
                    onClick={() => setActive(step.id)}
                    className={`w-full text-left rounded-xl p-4 border transition flex flex-col justify-between min-h-[126px] ${
                      isSelected
                        ? 'bg-[#131d31] border-teal-400/70 ring-1 ring-teal-500/30'
                        : 'bg-[#070b13]/90 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-2.5">
                      <span className={`p-2 rounded-lg border ${step.color}`}>
                        <Icon size={16} />
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">{step.num}</span>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{step.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{step.sub}</div>
                    </div>
                  </button>

                  {idx < STEPS.length - 1 && (
                    <ArrowRight
                      size={18}
                      className="hidden lg:block text-teal-500/70 shrink-0"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Spotlight Strip */}
          <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex items-center gap-3">
            <span className="text-[11px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded shrink-0">
              STEP {current.num} · {current.title}
            </span>
            <p className="text-xs sm:text-sm text-slate-200">{current.explain}</p>
          </div>
        </div>

        {/* Bottom Two Simple Cards on the Board */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Card 1: Why No Hallucinations */}
          <div className="bg-[#0d1320]/90 border border-slate-800 rounded-xl p-4 lg:p-5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400 mb-3">
              Why the AI Never Guesses Numbers
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="bg-[#070b13] border border-slate-800 px-3 py-1.5 rounded-lg text-slate-200">
                1. You ask a question
              </span>
              <ArrowRight size={14} className="text-teal-400" />
              <span className="bg-[#070b13] border border-slate-800 px-3 py-1.5 rounded-lg text-slate-200">
                2. Groq calls live DB &amp; ML tools
              </span>
              <ArrowRight size={14} className="text-teal-400" />
              <span className="bg-[#070b13] border border-slate-800 px-3 py-1.5 rounded-lg text-teal-300">
                3. Answer grounded in ₹ &amp; IST
              </span>
            </div>
          </div>

          {/* Card 2: Role-Based Security */}
          <div className="bg-[#0d1320]/90 border border-slate-800 rounded-xl p-4 lg:p-5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400 mb-3 flex items-center gap-1.5">
              <ShieldCheck size={13} />
              Role-Based Access (Chosen at Login)
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="bg-[#070b13] border border-amber-500/25 rounded-lg p-2.5">
                <div className="font-semibold text-amber-300">Admin</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Approve POs + Audit Log
                </div>
              </div>
              <div className="bg-[#070b13] border border-teal-500/25 rounded-lg p-2.5">
                <div className="font-semibold text-teal-300">Planner</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Forecast, CSV &amp; Draft PO
                </div>
              </div>
              <div className="bg-[#070b13] border border-slate-800 rounded-lg p-2.5">
                <div className="font-semibold text-slate-200">Viewer</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Read-only Reports
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="flex items-center justify-between text-[11px] text-slate-500 shrink-0">
        <span>Next.js 15 · FastAPI · scikit-learn · Groq (openai/gpt-oss-120b)</span>
        <span>Deployed on Vercel + Render</span>
      </footer>
    </div>
  );
}
