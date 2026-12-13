'use client';

import { useState } from 'react';
import { KeyRound, Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { sendChatMessage } from '../lib/api';

const QUICK_PROMPTS = [
  'Which SKUs are at critical risk?',
  'Forecast SKU-101 for 30 days',
  'Show overstocked items',
  'Executive summary',
];

export default function ChatPanel({ role, onDraftPO, onRefresh }) {
  const [messages, setMessages] = useState([
    {
      sender: 'assistant',
      text: 'Ask about stock status, demand forecasts, reorder priorities, or overstock.',
      provider: '',
      toolTrace: [],
      actions: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [groqKey, setGroqKey] = useState('');

  async function submitMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const history = messages
      .filter((m) => m.text)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await sendChatMessage(trimmed, role, history, groqKey);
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
    <aside className="bg-[#0f1522] border-l border-slate-800 flex flex-col h-screen sticky top-0">
      <div className="px-4 py-3.5 border-b border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Assistant</h2>
          <button
            type="button"
            onClick={() => setShowKeyInput((v) => !v)}
            title="Set Groq API Key"
            className={`p-1.5 rounded-md border text-xs transition ${
              groqKey.trim()
                ? 'bg-teal-500/10 border-teal-500/40 text-teal-400'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound size={13} />
          </button>
        </div>
        {showKeyInput && (
          <input
            type="password"
            placeholder="Groq API key (gsk_...) — optional if set in backend/.env"
            value={groqKey}
            onChange={(e) => setGroqKey(e.target.value)}
            className="mt-2.5 w-full bg-[#090d16] border border-slate-800 rounded-md px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-teal-500"
          />
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`px-3.5 py-2.5 rounded-lg text-xs leading-relaxed ${
              m.sender === 'user'
                ? 'bg-teal-600 text-white self-end max-w-[85%]'
                : 'bg-[#161f30] border border-slate-800 text-slate-200 self-start w-full'
            }`}
          >
            {m.sender === 'user' ? (
              <div>{m.text}</div>
            ) : (
              <div className="chat-markdown">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {m.text.replace(/<br\s*\/?>/gi, '\n')}
                </ReactMarkdown>
              </div>
            )}

            {(m.provider || (m.toolTrace && m.toolTrace.length > 0)) && (
              <div className="mt-2.5 pt-2 border-t border-slate-800 flex flex-wrap gap-1.5 items-center">
                {m.provider && (
                  <span className="text-[10px] font-mono text-slate-400 bg-[#090d16] border border-slate-800 px-1.5 py-0.5 rounded">
                    {m.provider}
                  </span>
                )}
                {m.toolTrace?.map((t, i) => (
                  <span
                    key={i}
                    className="text-[10px] font-mono text-teal-400 bg-teal-500/10 border border-teal-500/25 px-1.5 py-0.5 rounded"
                  >
                    {t.tool}
                  </span>
                ))}
              </div>
            )}

            {m.actions && m.actions.length > 0 && (
              <div className="mt-2.5 flex flex-col gap-1.5">
                {m.actions.map((act, i) => (
                  <button
                    key={i}
                    onClick={() => onDraftPO(act.sku, act.quantity, 'Triggered from Assistant')}
                    className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium px-2.5 py-1.5 rounded-md text-left transition"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="px-3.5 py-2.5 rounded-lg text-xs bg-[#161f30] border border-slate-800 text-slate-400 self-start">
            Querying inventory tools...
          </div>
        )}
      </div>

      <div className="px-4 py-2 border-t border-slate-800 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => submitMessage(q)}
            className="text-[11px] bg-[#161f30] hover:bg-slate-800 border border-slate-800 text-slate-300 px-2.5 py-1 rounded-md transition"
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
        className="p-3 border-t border-slate-800 flex gap-2"
      >
        <input
          type="text"
          placeholder="Ask about stock, forecasts, or reorders..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 bg-[#090d16] border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-teal-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white px-3 py-2 rounded-md transition"
        >
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
}
