'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Lock, Mail, Shield, User } from 'lucide-react';
import { loginUser, registerUser, setStoredUser } from '../../lib/api';

const DEMO_ACCOUNTS = [
  {
    name: 'Raj Ojha',
    email: 'admin@inventory.ai',
    password: 'admin123',
    role: 'admin',
    title: 'Supply Chain Director',
    access: 'Approve POs, Audit Log, Full Access',
  },
  {
    name: 'Nishchay Agarwal',
    email: 'planner@inventory.ai',
    password: 'planner123',
    role: 'planner',
    title: 'Lead Demand Planner',
    access: 'Draft POs, CSV Ingest, AI Assistant',
  },
  {
    name: 'Pranjal Yagyasaini',
    email: 'viewer@inventory.ai',
    password: 'viewer123',
    role: 'viewer',
    title: 'Operations Analyst',
    access: 'Read-Only Forecasts & Reports',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState('login'); // login | register
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('planner@inventory.ai');
  const [password, setPassword] = useState('planner123');
  const [role, setRole] = useState('planner');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user =
        mode === 'login'
          ? await loginUser(email, password)
          : await registerUser({ full_name: fullName, email, password, role });
      setStoredUser(user);
      router.push('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function quickFill(acc) {
    setMode('login');
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#070b13] text-slate-100">
      {/* Left Editorial Visual Panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-10 overflow-hidden border-r border-slate-800/80">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/images/login-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070b13] via-[#070b13]/65 to-[#070b13]/40" />

        <div className="relative z-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white transition"
          >
            <ArrowLeft size={14} />
            Back to Home
          </Link>
        </div>

        <div className="relative z-10 max-w-md">
          <h2 className="text-3xl font-semibold text-white leading-tight">
            Role-based access for every planning team.
          </h2>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            Sign in with your assigned account or create a new user with Admin, Planner, or Viewer
            permissions. Your role is locked to your session upon sign-in.
          </p>

          <div className="mt-6 space-y-2.5 text-xs">
            <div className="bg-[#0d1320]/85 backdrop-blur border border-slate-800 rounded-lg p-3.5">
              <span className="text-amber-400 font-semibold">Admin</span> — Approve or cancel
              purchase orders and inspect the full RBAC audit trail.
            </div>
            <div className="bg-[#0d1320]/85 backdrop-blur border border-slate-800 rounded-lg p-3.5">
              <span className="text-teal-400 font-semibold">Planner</span> — Run forecasts,
              upload sales CSVs, and draft supplier purchase orders.
            </div>
            <div className="bg-[#0d1320]/85 backdrop-blur border border-slate-800 rounded-lg p-3.5">
              <span className="text-slate-300 font-semibold">Viewer</span> — Inspect stock
              health, forecasts, and read-only analytics.
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
            >
              <ArrowLeft size={14} />
              Back to Home
            </Link>
          </div>

          <div className="bg-[#0d1320] border border-slate-800 rounded-xl p-6 sm:p-7 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-lg font-semibold text-white">
                  {mode === 'login' ? 'Sign in to Console' : 'Create Account'}
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  {mode === 'login'
                    ? 'Select a demo user below or enter credentials'
                    : 'Choose your role and credentials'}
                </p>
              </div>
              <div className="inline-flex bg-[#070b13] border border-slate-800 rounded-md p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`px-2.5 py-1 rounded transition ${
                    mode === 'login' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={`px-2.5 py-1 rounded transition ${
                    mode === 'register' ? 'bg-slate-800 text-white font-medium' : 'text-slate-400'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-md bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Full Name</label>
                  <div className="relative">
                    <User
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Alex Rivera"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-[#070b13] border border-slate-800 rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Email</label>
                <div className="relative">
                  <Mail
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#070b13] border border-slate-800 rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[#070b13] border border-slate-800 rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1.5">Assign Role</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['admin', 'planner', 'viewer'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`py-2 px-2 rounded-md border text-xs capitalize font-medium transition flex items-center justify-center gap-1.5 ${
                          role === r
                            ? 'bg-teal-500/15 border-teal-500/50 text-teal-300'
                            : 'bg-[#070b13] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Shield size={12} />
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold py-2.5 rounded-md transition"
              >
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account & Enter Console'}
              </button>
            </form>

            {mode === 'login' && (
              <div className="mt-6 pt-5 border-t border-slate-800">
                <div className="text-[11px] text-slate-400 mb-2.5">
                  Quick-select demo user (fills email &amp; password):
                </div>
                <div className="space-y-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => quickFill(acc)}
                      className={`w-full text-left p-2.5 rounded-lg border transition flex items-center justify-between ${
                        email === acc.email
                          ? 'bg-teal-500/10 border-teal-500/40'
                          : 'bg-[#070b13] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-medium text-slate-100">{acc.name}</div>
                        <div className="text-[11px] text-slate-400">{acc.access}</div>
                      </div>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300">
                        {acc.role}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
