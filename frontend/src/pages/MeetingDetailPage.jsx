import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Mic, Clock, Users, CheckSquare, MessageSquare,
  Target, TrendingUp, FileText, Loader, AlertTriangle,
  RefreshCw, Star, Send, ChevronDown, ChevronUp, Sparkles,
  Download, Copy, Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { meetingsAPI, chatAPI } from '../services/api';
import {
  formatDuration, getStatusConfig, getPriorityConfig,
  getActionStatusConfig, getSentimentColor, getMeetingTypeColor,
} from '../utils/helpers';
import { uuidv4 } from '../utils/uuid';

const TABS = [
  { id: 'summary',    label: 'Summary',      icon: TrendingUp   },
  { id: 'transcript', label: 'Transcript',   icon: FileText     },
  { id: 'decisions',  label: 'Decisions',    icon: Target       },
  { id: 'actions',    label: 'Action Items', icon: CheckSquare  },
  { id: 'chat',       label: 'AI Chat',      icon: MessageSquare },
];

export default function MeetingDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState('summary');
  const [sessionId]               = useState(uuidv4);

  const { data, isLoading, error } = useQuery({
    queryKey: ['meeting', id],
    queryFn: () => meetingsAPI.get(id),
    refetchInterval: q => {
      const s = q.state.data?.data?.meeting?.status;
      return ['uploading','transcribing','analyzing','embedding'].includes(s) ? 3000 : false;
    },
  });

  const meeting     = data?.data?.meeting;
  const statusCfg   = getStatusConfig(meeting?.status);
  const isProcessing = ['uploading','transcribing','analyzing','embedding'].includes(meeting?.status);

  if (isLoading) return (
    <div className="flex items-center justify-center h-full py-20">
      <Loader className="w-6 h-6 animate-spin text-brand-500" />
    </div>
  );

  if (error) return (
    <div className="p-6 text-center">
      <AlertTriangle className="mx-auto text-red-400 mb-3" size={32} />
      <p className="text-slate-700 font-medium">Failed to load meeting</p>
      <Link to="/meetings" className="btn-secondary mt-4">← Back to meetings</Link>
    </div>
  );

  const pendingCount = meeting?.analysis?.actionItems?.filter(a => a.status === 'pending').length || 0;

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* ── Top header ─────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 shrink-0">
        <div className="max-w-6xl mx-auto">
          <Link to="/meetings" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 mb-3">
            <ArrowLeft size={15} /> Meetings
          </Link>

          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900 line-clamp-1">{meeting?.title}</h1>
                {meeting?.isStarred && <Star size={16} className="text-amber-400 fill-amber-400 shrink-0" />}
              </div>
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${statusCfg.color}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                  {statusCfg.label}
                </span>
                {meeting?.date && (
                  <span className="text-xs text-slate-400">{format(new Date(meeting.date), 'MMM d, yyyy')}</span>
                )}
                {meeting?.duration > 0 && (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Clock size={11} /> {formatDuration(meeting.duration)}
                  </span>
                )}
                {meeting?.analysis?.participants?.length > 0 && (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <Users size={11} /> {meeting.analysis.participants.length} participants
                  </span>
                )}
                <span className={`badge ${getMeetingTypeColor(meeting?.analysis?.meetingType)}`}>
                  {meeting?.analysis?.meetingType || 'general'}
                </span>
              </div>
            </div>
          </div>

          {/* Processing bar */}
          {isProcessing && (
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} className="mt-4">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
                  {statusCfg.label}…
                </span>
                <span>{meeting?.processingProgress || 0}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <motion.div className="bg-gradient-to-r from-brand-400 to-brand-600 h-1.5 rounded-full"
                  animate={{ width: `${meeting?.processingProgress || 15}%` }}
                  transition={{ duration: 0.6 }} />
              </div>
            </motion.div>
          )}

          {/* Failed banner */}
          {meeting?.status === 'failed' && (
            <div className="mt-3 flex items-center gap-2.5 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertTriangle size={15} className="text-red-500 shrink-0" />
              <p className="text-xs text-red-700 flex-1">{meeting?.processingError || 'Processing failed'}</p>
              <button
                onClick={async () => {
                  await meetingsAPI.reprocess(id);
                  toast.success('Reprocessing started');
                  qc.invalidateQueries(['meeting', id]);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-xs rounded-lg hover:bg-red-700">
                <RefreshCw size={12} /> Retry
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Tab bar ────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 shrink-0">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex gap-0 overflow-x-auto">
            {TABS.map(({ id: tid, label, icon: Icon }) => (
              <button key={tid} onClick={() => setActiveTab(tid)}
                className={`flex items-center gap-1.5 px-4 py-3.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap
                  ${activeTab === tid
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'}`}>
                <Icon size={14} />
                {label}
                {tid === 'actions' && pendingCount > 0 && (
                  <span className="ml-0.5 bg-brand-100 text-brand-700 text-xs rounded-full px-1.5 py-0.5 leading-none">
                    {pendingCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Tab content ────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-6">
          <AnimatePresence mode="wait">
            <motion.div key={activeTab}
              initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
              transition={{ duration: 0.15 }}>
              {activeTab === 'summary'    && <SummaryTab    meeting={meeting} />}
              {activeTab === 'transcript' && <TranscriptTab meeting={meeting} />}
              {activeTab === 'decisions'  && <DecisionsTab  meeting={meeting} />}
              {activeTab === 'actions'    && (
                <ActionsTab meeting={meeting} onUpdate={() => qc.invalidateQueries(['meeting', id])} />
              )}
              {activeTab === 'chat' && (
                <ChatTab meetingId={id} meetingTitle={meeting?.title}
                  sessionId={sessionId} isReady={meeting?.status === 'completed'} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   SUMMARY TAB
══════════════════════════════════════════════════════════════ */
function SummaryTab({ meeting }) {
  if (!meeting?.analysis?.executiveSummary)
    return <ProcessingPlaceholder message="Generating summaries and analysis…" />;

  const a = meeting.analysis;

  return (
    <div className="space-y-5">
      {/* Two summaries */}
      <div className="grid lg:grid-cols-2 gap-4">
        <SummaryCard icon="⚡" title="Executive Summary" text={a.executiveSummary} />
        <SummaryCard icon="📋" title="Detailed Summary"  text={a.detailedSummary}  muted />
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Sentiment',    value: a.sentiment?.overall || 'neutral', cls: `capitalize ${getSentimentColor(a.sentiment?.overall)}` },
          { label: 'Decisions',    value: a.decisions?.length   || 0, cls: 'text-brand-600   font-bold' },
          { label: 'Action Items', value: a.actionItems?.length  || 0, cls: 'text-amber-600   font-bold' },
          { label: 'Participants', value: a.participants?.length || 0, cls: 'text-emerald-600 font-bold' },
        ].map(m => (
          <div key={m.label} className="card p-4 text-center">
            <p className={`text-2xl ${m.cls}`}>{m.value}</p>
            <p className="text-xs text-slate-400 mt-0.5">{m.label}</p>
          </div>
        ))}
      </div>

      {/* Key topics */}
      {a.keyTopics?.length > 0 && (
        <div className="card p-5">
          <h3 className="section-title text-base mb-4">Key Discussion Topics</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {a.keyTopics.map((t, i) => (
              <div key={i} className="p-3.5 bg-surface-50 rounded-xl border border-slate-100">
                <p className="text-sm font-semibold text-slate-800">{t.title}</p>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{t.summary}</p>
                {t.duration && (
                  <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1">
                    <Clock size={10} /> {t.duration}
                  </p>
                )}
                {t.speakers?.length > 0 && (
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t.speakers.join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Participants */}
      {a.participants?.length > 0 && (
        <div className="card p-5">
          <h3 className="section-title text-base mb-4">Participants</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {a.participants.map((p, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-surface-50 rounded-xl border border-slate-100">
                <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center shrink-0">
                  <span className="text-sm font-semibold text-brand-700">{p.name.charAt(0).toUpperCase()}</span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                  <p className="text-xs text-slate-400 truncate">{p.role || 'Participant'} · {p.speakingTime}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Follow-up */}
      {a.followUpRequired && (
        <div className="flex items-center gap-2.5 p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <AlertTriangle size={16} className="text-amber-500 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-800">Follow-up required</p>
            {a.nextMeetingDate && (
              <p className="text-xs text-amber-600 mt-0.5">Next meeting: {a.nextMeetingDate}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ icon, title, text, muted }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="section-title text-base flex items-center gap-2">
          <span className="w-6 h-6 bg-surface-100 rounded flex items-center justify-center text-xs">{icon}</span>
          {title}
        </h3>
        <button onClick={copy} className="p-1.5 rounded-lg hover:bg-surface-100 text-slate-400 hover:text-slate-600">
          {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
        </button>
      </div>
      <p className={`text-sm leading-relaxed ${muted ? 'text-slate-600' : 'text-slate-700'}`}>{text}</p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   TRANSCRIPT TAB
══════════════════════════════════════════════════════════════ */
function TranscriptTab({ meeting }) {
  const [expanded, setExpanded] = useState(false);
  const [copied,   setCopied]   = useState(false);

  if (!meeting?.transcript?.fullText)
    return <ProcessingPlaceholder message="Transcribing audio…" />;

  const segments      = meeting.transcript.segments || [];
  const hasSegments   = segments.length > 0;
  const visibleSegs   = expanded ? segments : segments.slice(0, 10);
  const fullText      = meeting.transcript.fullText;

  const copyAll = () => {
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <h2 className="section-title">Transcript</h2>
          <span className="badge-gray">{meeting.transcript.wordCount?.toLocaleString()} words</span>
          <span className="badge-gray">{meeting.transcript.language?.toUpperCase()}</span>
        </div>
        <button onClick={copyAll} className="btn-ghost text-xs gap-1.5">
          {copied ? <><Check size={13} className="text-emerald-500" /> Copied!</> : <><Copy size={13} /> Copy all</>}
        </button>
      </div>

      <div className="card p-5">
        {hasSegments ? (
          <>
            <div className="space-y-3">
              {visibleSegs.map((seg, i) => (
                <div key={i} className="transcript-segment">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-semibold text-brand-600">{seg.speaker}</span>
                    {seg.startTime > 0 && (
                      <span className="text-xs text-slate-300 font-mono">{formatDuration(Math.round(seg.startTime))}</span>
                    )}
                    {seg.confidence < 0.7 && (
                      <span className="text-xs text-amber-400">low confidence</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{seg.text}</p>
                </div>
              ))}
            </div>
            {segments.length > 10 && (
              <button onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-800 mt-4">
                {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                {expanded ? 'Show less' : `Show ${segments.length - 10} more segments`}
              </button>
            )}
          </>
        ) : (
          <div className="prose prose-sm max-w-none">
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {expanded ? fullText : fullText.slice(0, 1800)}
              {!expanded && fullText.length > 1800 && '…'}
            </p>
            {fullText.length > 1800 && (
              <button onClick={() => setExpanded(!expanded)}
                className="text-sm text-brand-600 hover:text-brand-800 mt-2">
                {expanded ? 'Show less' : 'Read full transcript'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   DECISIONS TAB
══════════════════════════════════════════════════════════════ */
function DecisionsTab({ meeting }) {
  if (!meeting?.analysis?.decisions)
    return <ProcessingPlaceholder message="Extracting decisions…" />;

  const decisions = meeting.analysis.decisions;

  if (decisions.length === 0)
    return (
      <div className="card p-10 text-center">
        <Target size={28} className="mx-auto text-slate-200 mb-2" />
        <p className="text-sm text-slate-500">No explicit decisions recorded in this meeting.</p>
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="section-title">Decisions Made</h2>
        <span className="badge-purple">{decisions.length} total</span>
      </div>
      <div className="space-y-3">
        {decisions.map((d, i) => (
          <motion.div key={d.id} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay: i * 0.07 }}
            className="card p-5">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-sm font-bold text-brand-600">#{i + 1}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900">{d.decision}</p>
                {d.rationale && (
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    <span className="font-medium text-slate-600">Rationale: </span>{d.rationale}
                  </p>
                )}
                <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                  {d.madeBy && (
                    <span className="text-xs text-slate-500">
                      By: <span className="font-medium text-slate-700">{d.madeBy}</span>
                    </span>
                  )}
                  <span className={`badge ${d.impact === 'high' ? 'badge-red' : d.impact === 'medium' ? 'badge-yellow' : 'badge-gray'}`}>
                    {d.impact} impact
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   ACTIONS TAB
══════════════════════════════════════════════════════════════ */
function ActionsTab({ meeting, onUpdate }) {
  if (!meeting?.analysis?.actionItems)
    return <ProcessingPlaceholder message="Extracting action items…" />;

  const items = meeting.analysis.actionItems;

  const handleStatusChange = async (item, newStatus) => {
    try {
      await meetingsAPI.updateActionItem(meeting._id, item.id, { status: newStatus });
      toast.success('Updated');
      onUpdate();
    } catch { toast.error('Update failed'); }
  };

  const groups = {
    pending:     items.filter(i => i.status === 'pending'),
    in_progress: items.filter(i => i.status === 'in_progress'),
    completed:   items.filter(i => i.status === 'completed'),
    cancelled:   items.filter(i => i.status === 'cancelled'),
  };

  const done = groups.completed.length;
  const pct  = items.length ? Math.round((done / items.length) * 100) : 0;

  if (items.length === 0)
    return (
      <div className="card p-10 text-center">
        <CheckSquare size={28} className="mx-auto text-slate-200 mb-2" />
        <p className="text-sm text-slate-500">No action items found in this meeting.</p>
      </div>
    );

  return (
    <div className="space-y-5">
      {/* Progress bar */}
      <div className="card p-4 flex items-center gap-4">
        <div className="flex-1">
          <div className="flex justify-between text-xs text-slate-500 mb-1.5">
            <span className="font-medium">{done}/{items.length} completed</span>
            <span>{pct}%</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <motion.div className="bg-emerald-500 h-2 rounded-full"
              initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} />
          </div>
        </div>
      </div>

      {/* Grouped lists */}
      {Object.entries(groups).map(([status, statusItems]) =>
        statusItems.length === 0 ? null : (
          <div key={status}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5 px-1 flex items-center gap-2">
              {status.replace('_', ' ')}
              <span className="text-slate-300">({statusItems.length})</span>
            </h3>
            <div className="space-y-2.5">
              {statusItems.map((item, i) => {
                const pc = getPriorityConfig(item.priority);
                const borderColor =
                  item.priority === 'critical' ? 'border-l-red-500' :
                  item.priority === 'high'     ? 'border-l-orange-400' :
                  item.priority === 'medium'   ? 'border-l-amber-400' : 'border-l-green-400';

                return (
                  <motion.div key={item.id}
                    initial={{ opacity:0, x:-8 }} animate={{ opacity:1, x:0 }} transition={{ delay: i * 0.05 }}
                    className={`card p-4 border-l-4 ${borderColor} ${status === 'completed' ? 'opacity-55' : ''} ${status === 'cancelled' ? 'opacity-40' : ''}`}>
                    <div className="flex items-start gap-3">
                      <input type="checkbox"
                        checked={item.status === 'completed'}
                        onChange={() => handleStatusChange(item, item.status === 'completed' ? 'pending' : 'completed')}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-brand-600 cursor-pointer shrink-0" />

                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium ${status === 'completed' ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {item.task}
                        </p>
                        {item.context && (
                          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{item.context}</p>
                        )}
                        <div className="flex items-center gap-2.5 mt-2 flex-wrap">
                          <span className="text-xs font-medium text-slate-700">@{item.assignee}</span>
                          {item.deadline && (
                            <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              Due: {item.deadline}
                            </span>
                          )}
                          <span className={`badge ${pc.badge}`}>{item.priority}</span>
                        </div>
                      </div>

                      <select value={item.status}
                        onChange={e => handleStatusChange(item, e.target.value)}
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-600 shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-500">
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   CHAT TAB  (inline RAG)
══════════════════════════════════════════════════════════════ */
function ChatTab({ meetingId, meetingTitle, sessionId, isReady }) {
  const [messages, setMessages] = useState([{
    role: 'assistant',
    content: isReady
      ? `Hi! I've analyzed **${meetingTitle}**. Ask me anything:\n\n• "What decisions were made?"\n• "Who is responsible for deployment?"\n• "What are the pending action items?"\n• "Summarize the key points"`
      : 'This meeting is still being processed. Please wait until it\'s complete.',
    id: 'intro',
  }]);
  const [input,   setInput]   = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async (text = input) => {
    const msg = text.trim();
    if (!msg || sending || !isReady) return;
    setInput('');
    setMessages(p => [...p, { role: 'user', content: msg, id: Date.now() }]);
    setSending(true);
    try {
      const res   = await chatAPI.sendMessage({ message: msg, sessionId, meetingId });
      const reply = res.data?.message;
      setMessages(p => [...p, { role: 'assistant', content: reply?.content, sources: reply?.sources, id: reply?.id }]);
    } catch {
      setMessages(p => [...p, { role: 'assistant', content: '⚠️ Something went wrong. Please try again.', id: Date.now() }]);
    } finally { setSending(false); }
  };

  const SUGGESTED = ['What decisions were made?','Who was assigned tasks?','What are the deadlines?','Key points summary'];

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 340px)', minHeight: 400 }}>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1">
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} gap-2`}>
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center shrink-0 mt-0.5 text-sm">🧠</div>
            )}
            <div className={msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai'}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              {msg.sources?.length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                  <p className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <Sparkles size={10} /> Sources
                  </p>
                  {msg.sources.map((s, i) => (
                    <div key={i} className="text-xs text-slate-400 bg-surface-50 rounded px-2 py-1">
                      <span className="font-medium text-slate-600">{s.meetingTitle}</span> · {s.relevanceScore}% match
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex justify-start gap-2">
            <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center text-sm shrink-0">🧠</div>
            <div className="chat-bubble-ai flex items-center gap-1.5 py-3">
              {[0,1,2].map(i => (
                <span key={i} className="processing-dot w-1.5 h-1.5 rounded-full bg-slate-400" style={{ animationDelay: `${i*0.2}s` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggested questions */}
      {messages.length <= 1 && isReady && (
        <div className="flex gap-2 flex-wrap pb-3">
          {SUGGESTED.map(q => (
            <button key={q} onClick={() => send(q)}
              className="text-xs px-3 py-1.5 bg-brand-50 text-brand-700 border border-brand-200 rounded-full hover:bg-brand-100 transition-colors">
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2 pt-3 border-t border-slate-100">
        <input type="text" className="input flex-1"
          placeholder={isReady ? 'Ask about this meeting…' : 'Processing…'}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          disabled={!isReady || sending} />
        <button onClick={() => send()} disabled={!input.trim() || sending || !isReady}
          className="btn-primary px-4 disabled:opacity-40">
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}

/* ── Processing placeholder ────────────────────────────────── */
function ProcessingPlaceholder({ message }) {
  return (
    <div className="card p-12 text-center">
      <div className="flex items-center justify-center gap-1.5 mb-3">
        {[0,1,2].map(i => (
          <span key={i} className="processing-dot w-2.5 h-2.5 rounded-full bg-brand-400"
            style={{ animationDelay: `${i*0.2}s` }} />
        ))}
      </div>
      <p className="text-sm text-slate-600 font-medium">{message}</p>
      <p className="text-xs text-slate-400 mt-1.5">This usually takes 1–3 minutes</p>
    </div>
  );
}
