'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bot,
  Check,
  Cpu,
  Database,
  LayoutDashboard,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

const MAX_STEP = 4;

export default function ArchitectureBoardPage() {
  const [slide, setSlide] = useState('diagram'); // 'diagram' | 'stack'
  const [step, setStep] = useState(1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || slide !== 'diagram') return;
    const timer = setInterval(() => {
      setStep((prev) => (prev >= MAX_STEP ? 1 : prev + 1));
    }, 2800);
    return () => clearInterval(timer);
  }, [playing, slide]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (slide === 'diagram') {
          setStep((prev) => (prev >= MAX_STEP ? 1 : prev + 1));
        } else {
          setSlide('diagram');
        }
      } else if (e.key === 'ArrowLeft') {
        setStep((prev) => (prev <= 1 ? MAX_STEP : prev - 1));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slide]);

  const cardClass = (active) =>
    `rounded-xl p-5 border transition-all duration-500 text-left w-full ${
      active
        ? 'bg-[#10192b] border-teal-400 shadow-[0_0_28px_rgba(20,184,166,0.16)]'
        : 'bg-[#0d1320]/95 border-slate-800/90 opacity-80 hover:opacity-100'
    }`;

  const iconWrap = (active) =>
    `p-2 rounded-lg border transition-colors duration-500 ${
      active
        ? 'bg-teal-500/15 border-teal-400/50 text-teal-300'
        : 'bg-[#070b13] border-slate-800 text-slate-400'
    }`;

  return (
    <div
      className="h-screen w-screen overflow-hidden bg-[#070b13] text-slate-100 flex flex-col justify-between px-8 py-6 select-none"
      style={{
        backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      {/* Header */}
      <header className="flex items-center justify-between gap-4 shrink-0">
        <div>
          {slide === 'diagram' ? (
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-sm bg-teal-400" />
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-teal-400">
                  System Architecture
                </div>
                <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                  From raw sales data to grounded reorder decisions
                </h1>
              </div>
            </div>
          ) : (
            <div className="h-11" />
          )}
        </div>

        <div className="flex items-center gap-2 opacity-75 hover:opacity-100 transition-opacity">
          <Link
            href="/"
            className="p-2 rounded-md bg-[#0d1320] border border-slate-800 text-slate-300 hover:text-white"
            title="Back to Home"
          >
            <ArrowLeft size={13} />
          </Link>

          {slide === 'diagram' && (
            <>
              <button
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0d1320] border border-slate-800 text-xs text-slate-200 hover:border-teal-500/50 transition"
              >
                {playing ? <Pause size={12} className="text-teal-400" /> : <Play size={12} className="text-teal-400" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                onClick={() => {
                  setPlaying(false);
                  setStep(1);
                }}
                className="p-2 rounded-md bg-[#0d1320] border border-slate-800 text-slate-300 hover:text-white"
                title="Reset"
              >
                <RotateCcw size={12} />
              </button>
            </>
          )}

          <div className="inline-flex bg-[#0d1320] border border-slate-800 rounded-md p-0.5 text-xs">
            <button
              onClick={() => setSlide('diagram')}
              className={`px-3 py-1 rounded transition ${
                slide === 'diagram' ? 'bg-teal-600 text-white font-medium' : 'text-slate-400'
              }`}
            >
              Architecture
            </button>
            <button
              onClick={() => setSlide('stack')}
              className={`px-3 py-1 rounded transition ${
                slide === 'stack' ? 'bg-teal-600 text-white font-medium' : 'text-slate-400'
              }`}
            >
              Tech Stack
            </button>
          </div>
        </div>
      </header>

      {/* SLIDE 1: Obsidian + Teal Animated Architecture Board */}
      {slide === 'diagram' ? (
        <main className="flex-1 flex flex-col justify-center items-center w-full max-w-6xl mx-auto">
          <div className="w-full grid grid-cols-[1fr_64px_1.08fr_64px_1fr_64px_1fr] items-center">
            {/* 1. User & RBAC */}
            <button onClick={() => setStep(1)} className={cardClass(step === 1)}>
              <div className="flex items-center justify-between mb-3">
                <span className={iconWrap(step === 1)}>
                  <ShieldCheck size={16} />
                </span>
                <span className="text-[10px] font-mono text-slate-500">01</span>
              </div>
              <div className="text-sm font-semibold text-white">User &amp; RBAC Gate</div>
              <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Next.js UI → FastAPI
                <br />
                Admin · Planner · Viewer
              </div>
            </button>

            {/* Arrow 1 -> 2 */}
            <svg viewBox="0 0 64 170" className="w-full h-44 overflow-visible">
              <path
                d="M 0 85 L 28 85 L 28 34 L 58 34"
                fill="none"
                stroke={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,29 64,34 56,39"
                fill={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-500"
              />
              <path
                d="M 28 85 L 28 136 L 58 136"
                fill="none"
                stroke={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,131 64,136 56,141"
                fill={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-500"
              />
            </svg>

            {/* 2. Parallel ML + DB/RAG */}
            <div className="flex flex-col items-center gap-3">
              <button onClick={() => setStep(2)} className={cardClass(step === 2)}>
                <div className="flex items-center justify-between mb-2.5">
                  <span className={iconWrap(step === 2)}>
                    <Cpu size={16} />
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">02A</span>
                </div>
                <div className="text-sm font-semibold text-white">ML Forecaster</div>
                <div className="text-xs text-slate-400 mt-1 leading-relaxed">
                  HistGradientBoosting
                  <br />
                  14d / 30d + 90% band
                </div>
              </button>

              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400/90">
                run in parallel
              </span>

              <button onClick={() => setStep(2)} className={cardClass(step === 2)}>
                <div className="flex items-center justify-between mb-2.5">
                  <span className={iconWrap(step === 2)}>
                    <Database size={16} />
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">02B</span>
                </div>
                <div className="text-sm font-semibold text-white">Live DB &amp; RAG</div>
                <div className="text-xs text-slate-400 mt-1 leading-relaxed">
                  SQLite / Postgres + TF-IDF
                  <br />
                  Stock, CSVs &amp; policies
                </div>
              </button>
            </div>

            {/* Arrow 2 -> 3 */}
            <svg viewBox="0 0 64 170" className="w-full h-44 overflow-visible">
              <path
                d="M 0 34 L 32 34 L 32 85 L 58 85"
                fill="none"
                stroke={step === 2 || step === 3 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <path
                d="M 0 136 L 32 136 L 32 85"
                fill="none"
                stroke={step === 2 || step === 3 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,80 64,85 56,90"
                fill={step === 2 || step === 3 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-500"
              />
            </svg>

            {/* 3. Groq AI Brain + tool loop */}
            <div className="relative">
              <div className="absolute -top-11 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <span className="text-[10px] font-mono text-amber-400/90 whitespace-nowrap mb-1">
                  tool loop (up to 4x)
                </span>
                <svg viewBox="0 0 120 26" className="w-28 h-6 overflow-visible">
                  <path
                    d="M 100 24 C 100 4, 20 4, 20 22"
                    fill="none"
                    stroke={step === 3 ? '#14b8a6' : '#334155'}
                    strokeWidth="1.75"
                    className="transition-colors duration-500"
                  />
                  <polygon
                    points="15,19 20,26 25,19"
                    fill={step === 3 ? '#14b8a6' : '#334155'}
                    className="transition-colors duration-500"
                  />
                </svg>
              </div>

              <button onClick={() => setStep(3)} className={cardClass(step === 3)}>
                <div className="flex items-center justify-between mb-3">
                  <span className={iconWrap(step === 3)}>
                    <Bot size={16} />
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">03</span>
                </div>
                <div className="text-sm font-semibold text-white">Groq AI Brain</div>
                <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  openai/gpt-oss-120b
                  <br />
                  6 live tools + fallback
                </div>
              </button>
            </div>

            {/* Arrow 3 -> 4 */}
            <svg viewBox="0 0 64 40" className="w-full h-10 overflow-visible">
              <line
                x1="0"
                y1="20"
                x2="58"
                y2="20"
                stroke={step === 3 || step === 4 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,15 64,20 56,25"
                fill={step === 3 || step === 4 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-500"
              />
            </svg>

            {/* 4. Grounded Output */}
            <button onClick={() => setStep(4)} className={cardClass(step === 4)}>
              <div className="flex items-center justify-between mb-3">
                <span className={iconWrap(step === 4)}>
                  <LayoutDashboard size={16} />
                </span>
                <span className="text-[10px] font-mono text-slate-500">04</span>
              </div>
              <div className="text-sm font-semibold text-white">Grounded Output</div>
              <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                ₹ INR &amp; IST verified
                <br />
                POs, Briefs &amp; Emails
              </div>
            </button>
          </div>
        </main>
      ) : (
        /* SLIDE 2: Our Obsidian + Teal Closing Stack Slide */
        <main className="flex-1 flex flex-col justify-center items-center text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-teal-400 bg-teal-500/10 border border-teal-500/30 px-3 py-1 rounded-full mb-5">
            PRODUCTION ARCHITECTURE
          </div>

          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white">
            GenAI Inventory <span className="text-teal-400">Assistant</span>
          </h1>

          <div className="mt-7 grid grid-cols-3 sm:grid-cols-6 gap-2.5 w-full max-w-2xl">
            {['Next.js 15', 'Tailwind', 'FastAPI', 'scikit-learn', 'Groq LLM', 'SQLAlchemy'].map(
              (tech) => (
                <div
                  key={tech}
                  className="bg-[#0d1320] border border-slate-800 text-slate-200 text-xs font-medium py-2 px-3 rounded-lg"
                >
                  {tech}
                </div>
              )
            )}
          </div>

          <div className="mt-8 space-y-2.5 text-sm text-slate-300 text-left">
            {[
              'Multi-user login with Admin, Planner & Viewer permissions',
              'Defensive CSV cleaning & moving-average fallbacks',
              '7 automated pytest checks & Next.js production build',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <Check size={15} className="text-teal-400 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-9 px-5 py-2.5 rounded-lg bg-[#0d1320] border border-teal-500/40 text-xs sm:text-sm text-slate-200">
            Accurate demand forecasts &amp; instant reorder decisions — in{' '}
            <span className="text-amber-300 font-medium">₹ INR</span> and{' '}
            <span className="text-teal-400 font-medium">IST</span>.
          </div>
        </main>
      )}

      {/* Footer */}
      <footer className="text-center text-xs text-slate-500 shrink-0 pb-1">
        {slide === 'diagram' ? (
          <span>
            Grounded in: <span className="text-slate-300">LIVE DB</span> ·{' '}
            <span className="text-slate-300">ML FORECAST</span> ·{' '}
            <span className="text-slate-300">TF-IDF RAG</span> ·{' '}
            <span className="text-slate-300">RBAC</span>
          </span>
        ) : (
          <span>Press Space or use Architecture / Tech Stack to switch</span>
        )}
      </footer>
    </div>
  );
}
