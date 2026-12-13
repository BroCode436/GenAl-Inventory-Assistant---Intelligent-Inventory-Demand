'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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

// Timeline steps (controlled by Space / ArrowRight / Click / Auto-Play):
// 1..4 = Architecture diagram stages
// 5    = Tech Stack slide: Title + 6 staggered tech pills
// 6    = Reveal Checkmark 1
// 7    = Reveal Checkmark 2
// 8    = Reveal Checkmark 3
// 9    = Reveal Bottom Summary Card
const MAX_STEP = 9;

export default function ArchitectureBoardPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [playing, setPlaying] = useState(false);

  const slide = step <= 4 ? 'diagram' : 'stack';

  useEffect(() => {
    if (!playing) return;
    const delay = step <= 4 ? 2600 : 1400;
    const timer = setTimeout(() => {
      setStep((prev) => (prev >= MAX_STEP ? 1 : prev + 1));
    }, delay);
    return () => clearTimeout(timer);
  }, [playing, step]);

  useEffect(() => {
    function onKey(e) {
      if (e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault();
        setStep((prev) => (prev >= MAX_STEP ? 1 : prev + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'Backspace') {
        e.preventDefault();
        setStep((prev) => (prev <= 1 ? MAX_STEP : prev - 1));
      } else if (e.key.toLowerCase() === 'p') {
        setPlaying((p) => !p);
      } else if (e.key === 'Escape') {
        router.back();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  const cardClass = (active) =>
    `rounded-xl p-5 border transition-all duration-700 text-left w-full ${
      active
        ? 'bg-[#10192b] border-teal-400 shadow-[0_0_28px_rgba(20,184,166,0.16)]'
        : 'bg-[#0d1320]/95 border-slate-800/90 opacity-75 hover:opacity-100'
    }`;

  const iconWrap = (active) =>
    `p-2 rounded-lg border transition-colors duration-700 ${
      active
        ? 'bg-teal-500/15 border-teal-400/50 text-teal-300'
        : 'bg-[#070b13] border-slate-800 text-slate-400'
    }`;

  const revealClass = (visible) =>
    `transition-all duration-700 ease-out ${
      visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
    }`;

  return (
    <div
      onClick={() => setStep((prev) => (prev >= MAX_STEP ? 1 : prev + 1))}
      className="h-screen w-screen overflow-hidden bg-[#070b13] text-slate-100 flex flex-col justify-between px-8 py-6 select-none cursor-pointer"
      style={{
        backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    >
      {/* Header (controls hidden unless hovered in top-right) */}
      <header className="flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              router.back();
            }}
            title="Go back (Esc)"
            className="p-2 rounded-md bg-[#0d1320]/80 border border-slate-800/80 text-slate-400 hover:text-white hover:border-slate-700 opacity-40 hover:opacity-100 transition"
          >
            <ArrowLeft size={14} />
          </button>

          <div
            className={`flex items-center gap-3 transition-opacity duration-500 ${
              slide === 'diagram' ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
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
        </div>

        {/* Hidden during recording; only appears when hovering top-right corner */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-2 opacity-0 hover:opacity-100 transition-opacity duration-300"
        >
          <Link
            href="/"
            className="p-2 rounded-md bg-[#0d1320] border border-slate-800 text-slate-300 hover:text-white"
            title="Back to Home"
          >
            <ArrowLeft size={13} />
          </Link>
          <button
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0d1320] border border-slate-800 text-xs text-slate-200"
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
        </div>
      </header>

      {/* SLIDE 1: Obsidian + Teal Animated Architecture Board */}
      {slide === 'diagram' ? (
        <main className="flex-1 flex flex-col justify-center items-center w-full max-w-6xl mx-auto">
          <div className="w-full grid grid-cols-[1fr_64px_1.08fr_64px_1fr_64px_1fr] items-center">
            {/* 1. User & RBAC */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                setStep(1);
              }}
              className={cardClass(step === 1)}
            >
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
            </div>

            {/* Arrow 1 -> 2 */}
            <svg viewBox="0 0 64 170" className="w-full h-44 overflow-visible">
              <path
                d="M 0 85 L 28 85 L 28 34 L 58 34"
                fill="none"
                stroke={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-700"
              />
              <polygon
                points="56,29 64,34 56,39"
                fill={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-700"
              />
              <path
                d="M 28 85 L 28 136 L 58 136"
                fill="none"
                stroke={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-700"
              />
              <polygon
                points="56,131 64,136 56,141"
                fill={step === 1 || step === 2 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-700"
              />
            </svg>

            {/* 2. Parallel ML + DB/RAG */}
            <div className="flex flex-col items-center gap-3">
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setStep(2);
                }}
                className={cardClass(step === 2)}
              >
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
              </div>

              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400/90">
                run in parallel
              </span>

              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setStep(2);
                }}
                className={cardClass(step === 2)}
              >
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
              </div>
            </div>

            {/* Arrow 2 -> 3 */}
            <svg viewBox="0 0 64 170" className="w-full h-44 overflow-visible">
              <path
                d="M 0 34 L 32 34 L 32 85 L 58 85"
                fill="none"
                stroke={step === 2 || step === 3 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-700"
              />
              <path
                d="M 0 136 L 32 136 L 32 85"
                fill="none"
                stroke={step === 2 || step === 3 ? '#14b8a6' : '#334155'}
                strokeWidth="2"
                className="transition-colors duration-700"
              />
              <polygon
                points="56,80 64,85 56,90"
                fill={step === 2 || step === 3 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-700"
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
                    className="transition-colors duration-700"
                  />
                  <polygon
                    points="15,19 20,26 25,19"
                    fill={step === 3 ? '#14b8a6' : '#334155'}
                    className="transition-colors duration-700"
                  />
                </svg>
              </div>

              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setStep(3);
                }}
                className={cardClass(step === 3)}
              >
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
              </div>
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
                className="transition-colors duration-700"
              />
              <polygon
                points="56,15 64,20 56,25"
                fill={step === 3 || step === 4 ? '#14b8a6' : '#334155'}
                className="transition-colors duration-700"
              />
            </svg>

            {/* 4. Grounded Output */}
            <div
              onClick={(e) => {
                e.stopPropagation();
                setStep(4);
              }}
              className={cardClass(step === 4)}
            >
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
            </div>
          </div>
        </main>
      ) : (
        /* SLIDE 2: Slow Staggered Reveal Tech Stack Slide */
        <main className="flex-1 flex flex-col justify-center items-center text-center max-w-3xl mx-auto">
          <div className={revealClass(step >= 5)}>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-teal-400 bg-teal-500/10 border border-teal-500/30 px-3 py-1 rounded-full mb-5">
              PRODUCTION ARCHITECTURE
            </div>

            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white">
              GenAI Inventory <span className="text-teal-400">Assistant</span>
            </h1>
          </div>

          <div className="mt-7 grid grid-cols-3 sm:grid-cols-6 gap-2.5 w-full max-w-2xl">
            {['Next.js 15', 'Tailwind', 'FastAPI', 'scikit-learn', 'Groq LLM', 'SQLAlchemy'].map(
              (tech, idx) => (
                <div
                  key={tech}
                  style={{ transitionDelay: `${idx * 130}ms` }}
                  className={`bg-[#0d1320] border border-slate-800 text-slate-200 text-xs font-medium py-2 px-3 rounded-lg transition-all duration-700 ease-out ${
                    step >= 5 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                  }`}
                >
                  {tech}
                </div>
              )
            )}
          </div>

          <div className="mt-8 space-y-3 text-sm text-slate-300 text-left">
            <div className={`flex items-center gap-2.5 ${revealClass(step >= 6)}`}>
              <Check size={15} className="text-teal-400 shrink-0" />
              <span>Multi-user login with Admin, Planner &amp; Viewer permissions</span>
            </div>
            <div className={`flex items-center gap-2.5 ${revealClass(step >= 7)}`}>
              <Check size={15} className="text-teal-400 shrink-0" />
              <span>Defensive CSV cleaning &amp; moving-average fallbacks</span>
            </div>
            <div className={`flex items-center gap-2.5 ${revealClass(step >= 8)}`}>
              <Check size={15} className="text-teal-400 shrink-0" />
              <span>7 automated pytest checks &amp; Next.js production build</span>
            </div>
          </div>

          <div
            className={`mt-9 px-5 py-2.5 rounded-lg bg-[#0d1320] border border-teal-500/40 text-xs sm:text-sm text-slate-200 ${revealClass(
              step >= 9
            )}`}
          >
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
          <span className="opacity-0">spacer</span>
        )}
      </footer>
    </div>
  );
}
