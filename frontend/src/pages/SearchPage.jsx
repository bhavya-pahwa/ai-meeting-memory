import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles, Mic, Clock, ArrowRight, Loader, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { searchAPI } from '../services/api';
import { formatDuration, getMeetingTypeColor } from '../utils/helpers';

const EXAMPLES = [
  'Who was assigned the deployment task?',
  'What was decided about authentication?',
  'What are the pending deadlines this week?',
  'Which meetings discussed infrastructure?',
  'What tasks were assigned to Mike?',
  'Decisions about database architecture',
];

export default function SearchPage() {
  const [query,   setQuery]   = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  const run = async (q = query) => {
    const t = q.trim();
    if (!t) return;
    setLoading(true); setResults(null);
    try {
      const res = await searchAPI.semantic(t, 12);
      setResults(res.data);
    } catch (err) {
      setResults({ error: err.message || 'Search failed', results: [] });
    } finally { setLoading(false); }
  };

  const clear = () => { setQuery(''); setResults(null); inputRef.current?.focus(); };

  return (
    <div className="p-6 max-w-4xl mx-auto">

      {/* Header */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 bg-brand-50 rounded-2xl mb-4">
          <Sparkles size={22} className="text-brand-500" />
        </div>
        <h1 className="page-title">Semantic Search</h1>
        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
          Search by <em>meaning</em> — not just keywords. Powered by AI embeddings &amp; vector similarity.
        </p>
      </div>

      {/* Search bar */}
      <div className="relative mb-6">
        <Search size={18} className="absolute left-4 top-3.5 text-slate-400 pointer-events-none" />
        <input ref={inputRef} type="text"
          className="w-full pl-11 pr-24 py-3.5 text-base bg-white border border-slate-200 rounded-xl
                     shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
          placeholder="Ask anything about your meetings…"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') run(); }} />
        {query && (
          <button onClick={clear} className="absolute right-16 top-3.5 text-slate-300 hover:text-slate-500">
            <X size={16} />
          </button>
        )}
        <button onClick={() => run()} disabled={!query.trim() || loading}
          className="absolute right-2 top-2 px-3 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium
                     hover:bg-brand-700 disabled:opacity-40 transition-all flex items-center gap-1.5">
          {loading ? <Loader size={14} className="animate-spin" /> : <Search size={14} />}
          Search
        </button>
      </div>

      {/* Example chips */}
      {!results && !loading && (
        <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }}>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Try searching for</p>
          <div className="grid sm:grid-cols-2 gap-2">
            {EXAMPLES.map(q => (
              <button key={q} onClick={() => { setQuery(q); run(q); }}
                className="flex items-center gap-2.5 px-4 py-3 text-left bg-white border border-slate-200 rounded-xl
                           text-sm text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700
                           transition-all group">
                <Sparkles size={13} className="text-slate-300 group-hover:text-brand-400 shrink-0" />
                {q}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Loader */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="relative w-10 h-10">
            <div className="absolute inset-0 border-3 border-brand-100 rounded-full" />
            <div className="absolute inset-0 border-3 border-brand-600 border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-sm text-slate-500">Searching across your meetings…</p>
          <p className="text-xs text-slate-400">Using semantic vector similarity</p>
        </div>
      )}

      {/* Results */}
      <AnimatePresence>
        {results && !loading && (
          <motion.div initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }}>

            {/* Meta row */}
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <p className="text-sm font-medium text-slate-700">
                  {(results.results?.length || 0) > 0
                    ? `${results.results.length} result${results.results.length !== 1 ? 's' : ''} for "${query}"`
                    : `No results for "${query}"`}
                </p>
                {results.expandedQuery && results.expandedQuery !== query && (
                  <p className="text-xs text-brand-500 mt-0.5 flex items-center gap-1">
                    <Sparkles size={11} /> AI expanded: "{results.expandedQuery}"
                  </p>
                )}
                <p className="text-xs text-slate-400 capitalize mt-0.5">{results.searchType} search</p>
              </div>
              <button onClick={clear} className="btn-ghost text-xs"><X size={13} /> Clear</button>
            </div>

            {results.error && (
              <div className="card p-4 border-red-200 bg-red-50 text-sm text-red-700">{results.error}</div>
            )}

            <div className="space-y-3">
              {(results.results || []).map((r, i) => (
                <motion.div key={r.meetingId}
                  initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} transition={{ delay: i * 0.05 }}
                  className="card hover:shadow-card-hover transition-all">
                  <Link to={`/meetings/${r.meetingId}`} className="block p-4">
                    <div className="flex items-start gap-4">
                      {/* Score */}
                      <div className="w-12 h-12 rounded-xl bg-brand-50 flex flex-col items-center justify-center shrink-0">
                        <span className="text-base font-bold text-brand-600 leading-none">{r.score}</span>
                        <span className="text-xs text-brand-400 leading-none mt-0.5">%</span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-slate-900 hover:text-brand-700">{r.meetingTitle}</p>
                          {r.metadata?.analysis?.meetingType && (
                            <span className={`badge ${getMeetingTypeColor(r.metadata.analysis.meetingType)}`}>
                              {r.metadata.analysis.meetingType}
                            </span>
                          )}
                        </div>

                        {r.metadata?.analysis?.executiveSummary && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {r.metadata.analysis.executiveSummary}
                          </p>
                        )}

                        {/* Matching excerpts */}
                        {r.excerpts?.slice(0, 2).map((exc, j) => (
                          <div key={j} className="mt-2 px-3 py-2 bg-brand-50 rounded-lg border border-brand-100">
                            <p className="text-xs text-brand-700 leading-relaxed line-clamp-2">
                              "…{exc.text}…"
                            </p>
                          </div>
                        ))}

                        <div className="flex items-center gap-3 mt-2">
                          {r.metadata?.date && (
                            <span className="text-xs text-slate-400">
                              {format(new Date(r.metadata.date), 'MMM d, yyyy')}
                            </span>
                          )}
                          {r.metadata?.duration > 0 && (
                            <span className="text-xs text-slate-400 flex items-center gap-0.5">
                              <Clock size={10} /> {formatDuration(r.metadata.duration)}
                            </span>
                          )}
                          <span className="text-xs text-slate-400">
                            {r.excerpts?.length || 0} matching segments
                          </span>
                        </div>
                      </div>

                      <ArrowRight size={15} className="text-slate-300 shrink-0 mt-1" />
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>

            {results.results?.length === 0 && !results.error && (
              <div className="card p-10 text-center">
                <Search size={28} className="mx-auto text-slate-200 mb-3" />
                <p className="text-sm font-medium text-slate-700">No matching meetings found</p>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  Try different keywords, or upload more meeting recordings
                </p>
                <button onClick={clear} className="btn-secondary">Clear search</button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
