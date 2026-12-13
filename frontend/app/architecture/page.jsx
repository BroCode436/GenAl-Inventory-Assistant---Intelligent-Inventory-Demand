'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Play, Pause, RotateCcw } from 'lucide-react';

// Step order for the timed/keyboard highlight sequence:
// 0 = none, 1 = User & RBAC, 2 = Parallel ML + DB/RAG, 3 = Groq AI Brain, 4 = Grounded Answer
const MAX_STEP = 4;

export default function ArchitecturePresentationPage() {
  const [slide, setSlide] = useState('diagram'); // 'diagram' | 'stack'
  const [step, setStep] = useState(1);
  const [playing, setPlaying] = useState(false);

  // Auto-advance highlight when playing
  useEffect(() => {
    if (!playing || slide !== 'diagram') return;
    const timer = setInterval(() => {
      setStep((prev) => (prev >= MAX_STEP ? 1 : prev + 1));
    }, 2800);
    return () => clearInterval(timer);
  }, [playing, slide]);

  // Space / ArrowRight advances step cleanly during screen recording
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

  const boxClass = (active) =>
    `rounded-xl px-5 py-4 border transition-all duration-500 text-left w-full ${
      active
        ? 'bg-[#2a3340] border-[#f5b014] shadow-[0_0_24px_rgba(245,176,20,0.12)]'
        : 'bg-[#252e3a] border-[#384352] opacity-85 hover:opacity-100'
    }`;

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#1b222c] text-slate-100 flex flex-col justify-between px-8 py-6 select-none">
      {/* Subtle top-right recording controls */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          {slide === 'diagram' ? (
            <>
              <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#f5b014]">
                HOW IT WORKS
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-white mt-1 tracking-tight">
                ML forecasting &amp; Groq AI, grounded in live data
              </h1>
            </>
          ) : (
            <div className="h-12" />
          )}
        </div>

        <div className="flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
          <Link
            href="/"
            className="p-2 rounded-md bg-[#252e3a] border border-[#384352] text-slate-300 hover:text-white"
            title="Back to Home"
          >
            <ArrowLeft size={13} />
          </Link>

          {slide === 'diagram' && (
            <>
              <button
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#252e3a] border border-[#384352] text-xs text-slate-200 hover:text-white"
              >
                {playing ? <Pause size={12} /> : <Play size={12} />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                onClick={() => {
                  setPlaying(false);
                  setStep(1);
                }}
                className="p-2 rounded-md bg-[#252e3a] border border-[#384352] text-slate-300 hover:text-white"
                title="Reset"
              >
                <RotateCcw size={12} />
              </button>
            </>
          )}

          <div className="inline-flex bg-[#252e3a] border border-[#384352] rounded-md p-0.5 text-xs">
            <button
              onClick={() => setSlide('diagram')}
              className={`px-2.5 py-1 rounded transition ${
                slide === 'diagram' ? 'bg-[#384352] text-white' : 'text-slate-400'
              }`}
            >
              Flow
            </button>
            <button
              onClick={() => setSlide('stack')}
              className={`px-2.5 py-1 rounded transition ${
                slide === 'stack' ? 'bg-[#384352] text-white' : 'text-slate-400'
              }`}
            >
              Stack
            </button>
          </div>
        </div>
      </div>

      {/* SLIDE 1: 1:55 Animated Architecture Diagram */}
      {slide === 'diagram' ? (
        <main className="flex-1 flex flex-col justify-center items-center w-full max-w-6xl mx-auto">
          <div className="w-full grid grid-cols-[1fr_64px_1.08fr_64px_1fr_64px_1fr] items-center">
            {/* Node 1: Request & RBAC */}
            <button onClick={() => setStep(1)} className={boxClass(step === 1)}>
              <div className="text-sm font-semibold text-white">User &amp; RBAC Gate</div>
              <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                Next.js UI · FastAPI
                <br />
                Admin / Planner / Viewer check
              </div>
            </button>

            {/* Arrow 1 -> 2 (splits to top & bottom) */}
            <svg viewBox="0 0 64 160" className="w-full h-40 overflow-visible">
              <path
                d="M 0 80 L 28 80 L 28 32 L 58 32"
                fill="none"
                stroke={step === 1 || step === 2 ? '#f5b014' : '#556274'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,27 64,32 56,37"
                fill={step === 1 || step === 2 ? '#f5b014' : '#556274'}
                className="transition-colors duration-500"
              />
              <path
                d="M 28 80 L 28 128 L 58 128"
                fill="none"
                stroke={step === 1 || step === 2 ? '#f5b014' : '#556274'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,123 64,128 56,133"
                fill={step === 1 || step === 2 ? '#f5b014' : '#556274'}
                className="transition-colors duration-500"
              />
            </svg>

            {/* Node 2: Parallel ML + DB/RAG */}
            <div className="flex flex-col items-center gap-3">
              <button onClick={() => setStep(2)} className={boxClass(step === 2)}>
                <div className="text-sm font-semibold text-white">ML Forecaster</div>
                <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  scikit-learn HistGradientBoosting
                  <br />
                  14d / 30d demand + 90% band
                </div>
              </button>

              <span className="text-[11px] text-slate-400 tracking-wide">run in parallel</span>

              <button onClick={() => setStep(2)} className={boxClass(step === 2)}>
                <div className="text-sm font-semibold text-white">Live DB &amp; RAG</div>
                <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  SQLite / Postgres + TF-IDF
                  <br />
                  Stock, lead times &amp; policies
                </div>
              </button>
            </div>

            {/* Arrow 2 -> 3 (merges from top & bottom) */}
            <svg viewBox="0 0 64 160" className="w-full h-40 overflow-visible">
              <path
                d="M 0 32 L 32 32 L 32 80 L 58 80"
                fill="none"
                stroke={step === 2 || step === 3 ? '#f5b014' : '#556274'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <path
                d="M 0 128 L 32 128 L 32 80"
                fill="none"
                stroke={step === 2 || step === 3 ? '#f5b014' : '#556274'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,75 64,80 56,85"
                fill={step === 2 || step === 3 ? '#f5b014' : '#556274'}
                className="transition-colors duration-500"
              />
            </svg>

            {/* Node 3: Groq AI Brain with self-loop */}
            <div className="relative">
              <div className="absolute -top-11 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <span className="text-[11px] text-slate-400 whitespace-nowrap mb-1">
                  tool loop, up to 4x
                </span>
                <svg viewBox="0 0 120 26" className="w-28 h-6 overflow-visible">
                  <path
                    d="M 100 24 C 100 4, 20 4, 20 22"
                    fill="none"
                    stroke={step === 3 ? '#f5b014' : '#556274'}
                    strokeWidth="1.75"
                    className="transition-colors duration-500"
                  />
                  <polygon
                    points="15,19 20,26 25,19"
                    fill={step === 3 ? '#f5b014' : '#556274'}
                    className="transition-colors duration-500"
                  />
                </svg>
              </div>

              <button onClick={() => setStep(3)} className={boxClass(step === 3)}>
                <div className="text-sm font-semibold text-white">Groq AI Brain</div>
                <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  openai/gpt-oss-120b
                  <br />
                  Calls 6 live DB &amp; ML tools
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
                stroke={step === 3 || step === 4 ? '#f5b014' : '#556274'}
                strokeWidth="2"
                className="transition-colors duration-500"
              />
              <polygon
                points="56,15 64,20 56,25"
                fill={step === 3 || step === 4 ? '#f5b014' : '#556274'}
                className="transition-colors duration-500"
              />
            </svg>

            {/* Node 4: Grounded Answer & Actions */}
            <button onClick={() => setStep(4)} className={boxClass(step === 4)}>
              <div className="text-sm font-semibold text-white">Grounded Output</div>
              <div className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                ₹ INR &amp; IST verified
                <br />
                PO drafts &amp; supplier emails
              </div>
            </button>
          </div>
        </main>
      ) : (
        /* SLIDE 2: 2:21 Closing Tech Stack Slide */
        <main className="flex-1 flex flex-col justify-center items-center text-center max-w-3xl mx-auto">
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white">
            GenAI Inventory <span className="text-[#f5b014]">Assistant</span>
          </h1>

          <div className="mt-7 flex flex-wrap justify-center gap-2.5">
            {['Next.js 15', 'Tailwind CSS', 'FastAPI', 'scikit-learn', 'Groq LLM', 'SQLAlchemy'].map(
              (tech) => (
                <span
                  key={tech}
                  className="bg-[#f5b014] text-[#1b222c] text-xs font-semibold px-4 py-1.5 rounded-full"
                >
                  {tech}
                </span>
              )
            )}
          </div>

          <div className="mt-8 space-y-2.5 text-sm text-slate-200 text-left">
            {[
              'Role-based access control (Admin · Planner · Viewer)',
              'Defensive CSV cleaning & moving-average fallbacks',
              '7 automated pytest checks & Next.js production build',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <Check size={15} className="text-[#f5b014] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-9 px-6 py-2.5 rounded-xl bg-[#252e3a] border border-[#f5b014]/60 text-sm font-medium text-[#f5b014]">
            Accurate demand forecasts &amp; instant reorder decisions — in ₹ and IST.
          </div>
        </main>
      )}

      {/* Bottom Legend (matches 1:55 slide footer) */}
      <footer className="text-center text-xs text-slate-400 shrink-0 pb-1">
        {slide === 'diagram' ? (
          <span>
            Every decision is grounded in:{' '}
            <span className="text-slate-200 font-medium">LIVE DB</span> ·{' '}
            <span className="text-slate-200 font-medium">ML FORECAST</span> ·{' '}
            <span className="text-slate-200 font-medium">TF-IDF RAG</span> ·{' '}
            <span className="text-slate-200 font-medium">RBAC</span>
          </span>
        ) : (
          <span className="text-slate-500">Press Space or click Flow / Stack to switch slides</span>
        )}
      </footer>
    </div>
  );
}
