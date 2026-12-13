'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BarChart3, Bot, Layers, ShieldCheck } from 'lucide-react';
import { getStoredUser } from '../lib/api';

const CAPABILITIES = [
  {
    icon: BarChart3,
    title: 'Demand Forecasting',
    desc: 'Gradient-boosted time-series predictions over 14-day and 30-day horizons with 90% confidence intervals.',
  },
  {
    icon: Bot,
    title: 'Grounded Assistant',
    desc: 'Groq tool-calling queries live stock, forecast drivers, and supplier policies before answering.',
  },
  {
    icon: Layers,
    title: 'What-If Simulation',
    desc: 'Stress-test demand spikes and supplier lead-time delays to recalculate reorder quantities in real time.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Gated Governance',
    desc: 'Separate Admin, Planner, and Viewer permissions with full purchase order approval and audit trails.',
  },
];

export default function LandingPage() {
  const [signedInUser, setSignedInUser] = useState(null);

  useEffect(() => {
    setSignedInUser(getStoredUser());
  }, []);

  return (
    <div className="min-h-screen bg-[#070b13] text-slate-100 flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070b13]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-400" />
            <span className="text-sm font-semibold tracking-tight text-white">
              Inventory Assistant
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs text-slate-300">
            <a href="#capabilities" className="hover:text-white transition">
              Capabilities
            </a>
            <Link href="/architecture" className="hover:text-white transition">
              Architecture
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            {signedInUser ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium px-4 py-2 rounded-md transition"
              >
                Open Console
                <ArrowRight size={14} />
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium px-4 py-2 rounded-md transition"
              >
                Sign In
                <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section with Generated Warehouse Backdrop */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="absolute inset-0 bg-cover bg-center scale-105"
          style={{ backgroundImage: "url('/images/hero-warehouse.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070b13]/95 via-[#070b13]/85 to-[#070b13]/65" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070b13] via-transparent to-[#070b13]/40" />

        <div className="relative max-w-6xl mx-auto px-6 py-24 lg:py-32">
          <div className="max-w-2xl">
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.12]">
              Inventory &amp; demand planning, grounded in live data.
            </h1>
            <p className="mt-5 text-base text-slate-300 leading-relaxed">
              Replace reactive spreadsheets with machine-learning demand forecasts, real-time
              stockout alerts, and an AI planning assistant that explains every reorder decision.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={signedInUser ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium px-5 py-2.5 rounded-md transition shadow-lg shadow-teal-950/50"
              >
                {signedInUser ? 'Continue to Console' : 'Sign In & Select Role'}
                <ArrowRight size={16} />
              </Link>
              <a
                href="#capabilities"
                className="inline-flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-sm font-medium px-5 py-2.5 rounded-md transition"
              >
                Explore Capabilities
              </a>
            </div>

            <div className="mt-10 pt-8 border-t border-white/10 grid grid-cols-3 gap-6 max-w-lg tabular-nums">
              <div>
                <div className="text-xl font-semibold text-white">14 / 30d</div>
                <div className="text-xs text-slate-400 mt-0.5">Forecast horizons</div>
              </div>
              <div>
                <div className="text-xl font-semibold text-amber-400">3 Roles</div>
                <div className="text-xs text-slate-400 mt-0.5">Admin · Planner · Viewer</div>
              </div>
              <div>
                <div className="text-xl font-semibold text-teal-400">Zero</div>
                <div className="text-xs text-slate-400 mt-0.5">Hallucinated stock counts</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="max-w-6xl mx-auto px-6 py-20 w-full">
        <div className="mb-10">
          <h2 className="text-2xl font-semibold text-white">Built for planning teams</h2>
          <p className="text-sm text-slate-400 mt-1.5">
            Every recommendation combines historical sales velocity, supplier lead times, and
            verifiable tool execution.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="bg-[#0d1320] border border-slate-800/90 hover:border-teal-500/40 rounded-lg p-5 transition"
              >
                <div className="w-8 h-8 rounded-md bg-teal-500/10 border border-teal-500/25 flex items-center justify-center text-teal-400 mb-4">
                  <Icon size={16} />
                </div>
                <h3 className="text-sm font-semibold text-white">{cap.title}</h3>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Architecture Strip */}
      <section id="workflow" className="border-t border-slate-800/80 bg-[#0a0f1a]">
        <div className="max-w-6xl mx-auto px-6 py-16">
          <h2 className="text-xl font-semibold text-white mb-6">End-to-end decision pipeline</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            {[
              ['01 · Data Pipeline', 'Clean & validate ERP sales CSVs with automatic fallback rules.'],
              ['02 · ML Forecasting', 'Train gradient-boosted lag & calendar models per SKU.'],
              ['03 · Grounded GenAI', 'Groq tool-calling + TF-IDF RAG over supplier policies.'],
              ['04 · PO Execution', 'Draft orders, preview supplier emails, and approve as Admin.'],
            ].map(([step, desc]) => (
              <div key={step} className="bg-[#0d1320] border border-slate-800 rounded-lg p-4">
                <div className="font-mono text-amber-400 font-medium mb-1.5">{step}</div>
                <p className="text-slate-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-800/80 py-6 px-6 text-center text-xs text-slate-500">
        GenAI Inventory Assistant · FastAPI · Next.js · Groq
      </footer>
    </div>
  );
}
