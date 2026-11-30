import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  timestamp: string;
}

export function OfferTrustChat({ currentPath }: { currentPath: string }) {
  const { user, token } = useAuth();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'advisor' | 'fast'>('advisor');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Hello! I am the OfferTrust Verification Advisor. Ask me how to verify an offer letter, interpret a SHA-256 duplicate or suspicious domain warning, report a recruitment scam, or manage salary consent.',
      modelUsed: 'gemini-4-hydrogen',
      timestamp: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const starterPrompts =
    currentPath === '/verify-offer' || currentPath.startsWith('/offers/')
      ? [
          'What red flags make an offer letter SUSPICIOUS?',
          'Why is an offer marked DUPLICATE?',
          'What does PENDING REVIEW mean for me?',
        ]
      : currentPath === '/salaries'
      ? [
          'How does candidate salary consent work?',
          'Can I withdraw my salary disclosure later?',
        ]
      : currentPath === '/companies'
      ? [
          'How do companies get verified on OfferTrust?',
          'How do I verify an HR email domain?',
        ]
      : [
          'How do I check if my offer letter is genuine?',
          'What if a recruiter asks for a laptop deposit?',
          'How do I test OfferTrust with demo accounts?',
        ];

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setError('');
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await apiRequest<{ reply: string; modelUsed: string }>(
        '/api/chat',
        {
          method: 'POST',
          token,
          body: {
            message: trimmed,
            history: historyForApi,
            mode,
            currentPath,
          },
        }
      );

      const botMsg: ChatMessage = {
        id: `m_${Date.now()}`,
        role: 'model',
        text: res.reply,
        modelUsed: res.modelUsed,
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the OfferTrust AI assistant.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    setError('');
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: 'Conversation cleared. How can I help you verify an offer letter, check a company domain, or stay safe from recruitment scams?',
        modelUsed:
          mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen',
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold shadow-lg border border-navy-700 transition-colors cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-teal-400" />
          <span className="whitespace-nowrap">Ask OfferTrust AI</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-2rem)] sm:w-[410px] h-[540px] max-h-[82vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-navy-900 text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck className="w-5 h-5 text-teal-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold font-display truncate">
                  OfferTrust Advisor
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {user ? `${user.role.replace('_', ' ')} Support` : 'Recruitment Safety Guide'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                title="Reset conversation"
                onClick={handleReset}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Close assistant"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-navy-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Model Mode Selector */}
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500">
              Response Mode
            </span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('advisor')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                  mode === 'advisor'
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Detailed Advisor
              </button>
              <button
                type="button"
                onClick={() => setMode('fast')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                  mode === 'fast'
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                <Zap className="w-3 h-3 text-teal-600" />
                <span>Fast Check</span>
              </button>
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-navy-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.text}
                </div>
                <div className="text-[10px] text-slate-400 mt-1 px-1 font-mono">
                  {msg.role === 'user' ? 'You' : msg.modelUsed || 'OfferTrust AI'} ·{' '}
                  {msg.timestamp}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                <span>Analyzing your question...</span>
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Contextual Starter Prompts */}
          {messages.length <= 2 && (
            <div className="px-3 py-2 border-t border-slate-200 bg-white flex gap-1.5 overflow-x-auto shrink-0">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  disabled={sending}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-navy-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about offer red flags, domains, or steps..."
              className="flex-1 px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="p-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
