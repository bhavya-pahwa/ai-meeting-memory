import { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, Loader, Sparkles, Brain, X, Plus, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { chatAPI } from '../services/api';
import useAuthStore from '../store/authStore';
import { uuidv4 } from '../utils/uuid';
import { useQuery } from '@tanstack/react-query';

const SUGGESTED = [
  'What action items are still pending across all meetings?',
  'Who has the most tasks assigned to them?',
  'What major decisions were made this month?',
  'Which meetings discussed deployment or infrastructure?',
  'What deadlines are coming up soon?',
  'Summarize the key themes across recent meetings',
];

export default function ChatPage() {
  const { user }      = useAuthStore();
  const [sessionId, setSessionId] = useState(uuidv4);
  const [messages,  setMessages]  = useState([]);
  const [input,     setInput]     = useState('');
  const [sending,   setSending]   = useState(false);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);

  // Init greeting
  useEffect(() => {
    setMessages([{
      id: 'intro', role: 'assistant',
      content: `Hi ${user?.name?.split(' ')[0] || 'there'}! 👋\n\nI'm your AI Meeting Memory assistant. I have access to all your meeting transcripts and can answer questions using semantic search across all of them.\n\nTry asking something like:\n• "What were the main decisions last week?"\n• "Who was assigned the infrastructure task?"\n• "What meetings discussed authentication?"`,
    }]);
  }, [user?.name]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  /* ── Sessions panel ─────────────────────────────────────── */
  const { data: sessionsData } = useQuery({
    queryKey: ['chat-sessions'],
    queryFn: chatAPI.getSessions,
    staleTime: 30_000,
  });
  const sessions = sessionsData?.data?.sessions || [];

  /* ── Send ───────────────────────────────────────────────── */
  const sendMessage = async (text = input) => {
    const msg = text.trim();
    if (!msg || sending) return;
    setInput('');
    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: msg }]);
    setSending(true);
    try {
      const res   = await chatAPI.sendMessage({ message: msg, sessionId });
      const reply = res.data?.message;
      setMessages(prev => [...prev, {
        id:        reply?.id || Date.now() + 1,
        role:      'assistant',
        content:   reply?.content,
        sources:   reply?.sources,
        latencyMs: reply?.latencyMs,
      }]);
    } catch {
      setMessages(prev => [...prev, {
        id: Date.now() + 1, role: 'assistant',
        content: '⚠️ Something went wrong. Please try again.',
      }]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  /* ── New chat ───────────────────────────────────────────── */
  const newChat = () => {
    const id = uuidv4();
    setSessionId(id);
    setMessages([{
      id: 'intro', role: 'assistant',
      content: 'New conversation started. Ask me anything about your meetings!',
    }]);
  };

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── Sessions sidebar ──────────────────────────────── */}
      <div className="hidden xl:flex flex-col w-60 bg-white border-r border-slate-200 shrink-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-700">Conversations</p>
          <button onClick={newChat}
            className="p-1.5 rounded-lg hover:bg-surface-100 text-slate-400 hover:text-brand-600 transition-colors"
            title="New chat">
            <Plus size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6 px-3">
              No past conversations yet
            </p>
          ) : (
            sessions.map(s => (
              <button key={s._id}
                onClick={() => {
                  setSessionId(s._id);
                  /* Loading history for session could be added here */
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-all group ${
                  sessionId === s._id
                    ? 'bg-brand-50 border border-brand-200'
                    : 'hover:bg-surface-50'
                }`}>
                <p className="text-xs font-medium text-slate-800 line-clamp-2 leading-snug">{s.lastMessage}</p>
                <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                  <Clock size={10} />
                  {formatDistanceToNow(new Date(s.lastActivity), { addSuffix: true })}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* ── Main chat ─────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-brand-100 rounded-xl flex items-center justify-center">
              <Brain size={18} className="text-brand-600" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-slate-900">AI Meeting Assistant</h1>
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Cross-meeting RAG · Gemini 1.5 Flash
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={newChat} className="btn-ghost text-xs gap-1.5">
              <Plus size={14} /> New Chat
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {messages.map((msg) => (
            <motion.div key={msg.id}
              initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} gap-2.5`}>

              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center shrink-0 mt-0.5">
                  <Brain size={15} className="text-brand-600" />
                </div>
              )}

              <div className={msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai max-w-[85%]'}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                {/* Source citations */}
                {msg.sources?.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-400 flex items-center gap-1">
                      <Sparkles size={10} /> Sources
                    </p>
                    {msg.sources.map((src, i) => (
                      <div key={i} className="flex items-center gap-2 bg-brand-50 rounded-lg px-2 py-1.5">
                        <span className="text-xs font-medium text-brand-700 truncate">{src.meetingTitle}</span>
                        <span className="text-xs text-brand-400 shrink-0 ml-auto">{src.relevanceScore}%</span>
                      </div>
                    ))}
                  </div>
                )}

                {msg.latencyMs > 0 && (
                  <p className="text-xs text-slate-300 mt-1.5">{msg.latencyMs}ms</p>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center shrink-0 mt-0.5">
                  <span className="text-xs font-semibold text-white">{user?.name?.charAt(0).toUpperCase()}</span>
                </div>
              )}
            </motion.div>
          ))}

          {sending && (
            <div className="flex justify-start gap-2.5">
              <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center shrink-0">
                <Brain size={15} className="text-brand-600" />
              </div>
              <div className="chat-bubble-ai flex items-center gap-1.5 py-3.5">
                {[0,1,2].map(i => (
                  <span key={i} className="processing-dot w-2 h-2 rounded-full bg-slate-300"
                    style={{ animationDelay:`${i*0.2}s` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggested questions (only shown at start) */}
        {messages.length <= 1 && (
          <div className="px-5 pb-2">
            <p className="text-xs text-slate-400 mb-2">Suggested questions</p>
            <div className="flex gap-2 flex-wrap">
              {SUGGESTED.slice(0, 4).map(q => (
                <button key={q} onClick={() => sendMessage(q)}
                  className="text-xs px-3 py-1.5 bg-brand-50 text-brand-700 border border-brand-200 rounded-full
                             hover:bg-brand-100 transition-colors max-w-[260px] truncate">
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input area */}
        <div className="border-t border-slate-200 px-5 py-4 bg-white shrink-0">
          <div className="flex gap-2.5">
            <input ref={inputRef} type="text" className="input flex-1"
              placeholder="Ask about any of your meetings…"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              disabled={sending} />
            <button onClick={() => sendMessage()} disabled={!input.trim() || sending}
              className="btn-primary px-4 disabled:opacity-40">
              {sending ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-2 text-center">
            Answers are grounded in your meeting transcripts via RAG · No hallucinations
          </p>
        </div>
      </div>
    </div>
  );
}
