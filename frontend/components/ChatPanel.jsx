'use client';

import { useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { sendChatMessage } from '../lib/api';

const QUICK_PROMPTS = [
  'Which items are at risk of stockout?',
  'Forecast SKU-101 for 30 days',
  'Show overstocked items',
  'Give me an executive summary',
];

export default function ChatPanel({ role, onDraftPO, onRefresh }) {
  const [messages, setMessages] = useState([
    {
      sender: 'assistant',
      text: 'Hi! Ask me in plain language about stock status, XGBoost demand forecasts, reorder alerts, or overstock.',
      toolTrace: [],
      actions: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function submitMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await sendChatMessage(trimmed, role);
      setMessages((prev) => [
        ...prev,
        {
          sender: 'assistant',
          text: res.reply,
          provider: res.provider,
          toolTrace: res.tool_trace || [],
          actions: res.suggested_actions || [],
        },
      ]);
      if (res.tool_trace?.some((t) => t.tool === 'draft_purchase_order')) {
        onRefresh();
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: 'assistant', text: `Error: ${err.message}`, toolTrace: [], actions: [] },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className="bg-navy-900 border-l border-navy-700 flex flex-col h-screen sticky top-0">
      <div className="p-4 border-b border-navy-700">
        <h2 className="text-base font-semibold flex items-center gap-2 text-white">
          <Bot size={18} className="text-teal-400" />
          GenAI Inventory Assistant
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Grounded in live DB, XGBoost &amp; RAG docs
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`px-3.5 py-2.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${
              m.sender === 'user'
                ? 'bg-teal-600 text-white self-end max-w-[88%]'
                : 'bg-navy-800 border border-navy-700 text-slate-200 self-start max-w-[96%]'
            }`}
          >
            <div>{m.text}</div>

            {m.toolTrace && m.toolTrace.length > 0 && (
              <div className="mt-2 pt-2 border-t border-navy-700 flex flex-wrap gap-1.5">
                {m.toolTrace.map((t, i) => (
                  <span
                    key={i}
                    className="text-[11px] text-teal-400 bg-teal-500/10 border border-teal-500/30 px-2 py-0.5 rounded"
                  >
                    ⚡ {t.tool}
                  </span>
                ))}
              </div>
            )}

            {m.actions && m.actions.length > 0 && (
              <div className="mt-2.5 flex flex-col gap-1.5">
                {m.actions.map((act, i) => (
                  <button
                    key={i}
                    onClick={() => onDraftPO(act.sku, act.quantity, 'Triggered from GenAI Assistant')}
                    className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition"
                  >
                    <Sparkles size={13} />
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="px-3.5 py-2.5 rounded-xl text-xs bg-navy-800 border border-navy-700 text-slate-400 self-start">
            Running inventory &amp; forecast tools...
          </div>
        )}
      </div>

      <div className="px-4 py-2 border-t border-navy-700 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => submitMessage(q)}
            className="text-[11px] bg-navy-800 hover:bg-navy-700 border border-navy-700 text-slate-300 px-2.5 py-1 rounded-full transition"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitMessage(input);
        }}
        className="p-3 border-t border-navy-700 flex gap-2"
      >
        <input
          type="text"
          placeholder="Ask about stock, forecasts, or reorders..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 bg-navy-950 border border-navy-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white px-3 py-2 rounded-lg transition"
        >
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
}
