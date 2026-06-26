import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Mic, Search, Upload, MoreVertical, Trash2,
  RefreshCw, Loader, Star, StarOff, Archive,
  ChevronDown,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { meetingsAPI } from '../services/api';
import {
  getStatusConfig, getMeetingTypeColor,
  formatDuration, formatFileSize, debounce,
} from '../utils/helpers';

const STATUS_FILTERS = [
  { value: '',            label: 'All'        },
  { value: 'completed',   label: 'Completed'  },
  { value: 'transcribing',label: 'Processing' },
  { value: 'failed',      label: 'Failed'     },
];

const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest first'  },
  { value: 'createdAt:asc',  label: 'Oldest first'  },
  { value: 'title:asc',      label: 'A → Z'         },
  { value: 'duration:desc',  label: 'Longest first' },
];

export default function MeetingsPage() {
  const [search,       setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort,         setSort]         = useState('createdAt:desc');
  const [page,         setPage]         = useState(1);
  const [openMenu,     setOpenMenu]     = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const qc = useQueryClient();

  const [sortBy, sortOrder] = sort.split(':');

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['meetings', page, search, statusFilter, sort, showArchived],
    queryFn: () =>
      meetingsAPI.list({
        page, limit: 12, search, status: statusFilter,
        sortBy, sortOrder, archived: showArchived,
      }),
    placeholderData: prev => prev,
  });

  const meetings   = data?.data        || [];
  const pagination = data?.pagination  || {};

  /* ── Handlers ─────────────────────────────────────────────── */
  const handleSearchChange = debounce(val => { setSearch(val); setPage(1); }, 350);

  const handleDelete = async (id, title) => {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try {
      await meetingsAPI.delete(id);
      toast.success('Meeting deleted');
      qc.invalidateQueries({ queryKey: ['meetings'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) { toast.error(err.message || 'Delete failed'); }
    setOpenMenu(null);
  };

  const handleToggleStar = async (meeting) => {
    try {
      await meetingsAPI.update(meeting._id, { isStarred: !meeting.isStarred });
      qc.invalidateQueries({ queryKey: ['meetings'] });
    } catch { toast.error('Update failed'); }
    setOpenMenu(null);
  };

  const handleToggleArchive = async (meeting) => {
    try {
      await meetingsAPI.update(meeting._id, { isArchived: !meeting.isArchived });
      toast.success(meeting.isArchived ? 'Unarchived' : 'Archived');
      qc.invalidateQueries({ queryKey: ['meetings'] });
    } catch { toast.error('Update failed'); }
    setOpenMenu(null);
  };

  const handleReprocess = async (id) => {
    try {
      await meetingsAPI.reprocess(id);
      toast.success('Reprocessing started');
      qc.invalidateQueries({ queryKey: ['meetings'] });
    } catch (err) { toast.error(err.message || 'Reprocess failed'); }
    setOpenMenu(null);
  };

  /* ── Render ────────────────────────────────────────────────── */
  return (
    <div className="p-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">Meetings</h1>
          {pagination.total !== undefined && (
            <p className="text-sm text-slate-500 mt-0.5">{pagination.total} total</p>
          )}
        </div>
        <Link to="/upload" className="btn-primary">
          <Upload size={15} /> Upload
        </Link>
      </div>

      {/* Filters row */}
      <div className="flex flex-wrap gap-3 mb-5">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={15} className="absolute left-3 top-3 text-slate-400 pointer-events-none" />
          <input type="text" className="input pl-9"
            placeholder="Search meetings…"
            onChange={e => handleSearchChange(e.target.value)} />
        </div>

        {/* Status pills */}
        <div className="flex gap-1.5 flex-wrap">
          {STATUS_FILTERS.map(f => (
            <button key={f.value}
              onClick={() => { setStatusFilter(f.value); setPage(1); }}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all ${
                statusFilter === f.value
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
              }`}>
              {f.label}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div className="relative">
          <select
            value={sort}
            onChange={e => setSort(e.target.value)}
            className="appearance-none pl-3 pr-8 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-600 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <ChevronDown size={13} className="absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
        </div>

        {/* Archived toggle */}
        <button
          onClick={() => setShowArchived(v => !v)}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-all ${
            showArchived ? 'bg-slate-700 text-white border-slate-700' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
          }`}>
          <Archive size={13} />
          {showArchived ? 'Hide Archived' : 'Archived'}
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader className="w-6 h-6 animate-spin text-brand-500" />
        </div>
      ) : meetings.length === 0 ? (
        <EmptyState hasFilters={!!(search || statusFilter)} />
      ) : (
        <>
          <div className={`space-y-2.5 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
            {meetings.map((m, i) => (
              <MeetingRow
                key={m._id}
                meeting={m}
                index={i}
                openMenu={openMenu}
                setOpenMenu={setOpenMenu}
                onDelete={handleDelete}
                onStar={handleToggleStar}
                onArchive={handleToggleArchive}
                onReprocess={handleReprocess}
              />
            ))}
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary disabled:opacity-40">
                ← Prev
              </button>
              <span className="text-sm text-slate-500 px-2">
                {page} / {pagination.pages}
              </span>
              <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="btn-secondary disabled:opacity-40">
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ── Meeting row card ────────────────────────────────────────── */
function MeetingRow({ meeting: m, index, openMenu, setOpenMenu, onDelete, onStar, onArchive, onReprocess }) {
  const statusCfg = getStatusConfig(m.status);
  const isProcessing = ['uploading','transcribing','analyzing','embedding'].includes(m.status);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className={`card hover:shadow-card-hover transition-all ${m.isArchived ? 'opacity-70' : ''}`}
    >
      <div className="flex items-center gap-4 p-4">
        {/* Icon */}
        <div className="w-11 h-11 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
          <Mic size={19} className="text-brand-500" />
        </div>

        {/* Main info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link to={`/meetings/${m._id}`}
              className="text-sm font-semibold text-slate-900 hover:text-brand-700 transition-colors line-clamp-1">
              {m.title}
            </Link>
            {m.isStarred  && <Star   size={13} className="text-amber-400 fill-amber-400 shrink-0" />}
            {m.isArchived && <Archive size={13} className="text-slate-400 shrink-0" />}
          </div>

          <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
            {m.analysis?.executiveSummary || (isProcessing ? 'Processing…' : '—')}
          </p>

          <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${statusCfg.color}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
              {statusCfg.label}
            </span>
            <span className={`badge ${getMeetingTypeColor(m.analysis?.meetingType)}`}>
              {m.analysis?.meetingType || 'general'}
            </span>
            <span className="text-xs text-slate-400">
              {formatDistanceToNow(new Date(m.createdAt), { addSuffix: true })}
            </span>
            {m.duration > 0 && (
              <span className="text-xs text-slate-400">{formatDuration(m.duration)}</span>
            )}
            <span className="text-xs text-slate-300 uppercase font-mono">{m.file?.format}</span>
          </div>
        </div>

        {/* Action count badge */}
        {m.status === 'completed' && (m.analysis?.actionItems?.length > 0) && (
          <div className="hidden sm:flex items-center shrink-0">
            <span className="text-xs text-slate-400 bg-surface-100 px-2 py-1 rounded-lg">
              {m.analysis.actionItems.filter(a => a.status === 'pending').length} pending
            </span>
          </div>
        )}

        {/* Context menu */}
        <div className="relative shrink-0">
          <button
            onClick={() => setOpenMenu(openMenu === m._id ? null : m._id)}
            className="p-1.5 rounded-lg hover:bg-surface-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <MoreVertical size={16} />
          </button>

          <AnimatePresence>
            {openMenu === m._id && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setOpenMenu(null)} />
                <motion.div
                  initial={{ opacity:0, scale:0.95, y:-4 }}
                  animate={{ opacity:1, scale:1,   y:0  }}
                  exit={{   opacity:0, scale:0.95, y:-4  }}
                  transition={{ duration: 0.1 }}
                  className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 min-w-[160px] py-1"
                >
                  <Link to={`/meetings/${m._id}`}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-surface-50"
                    onClick={() => setOpenMenu(null)}>
                    View Details
                  </Link>
                  <button onClick={() => onStar(m)}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-surface-50">
                    {m.isStarred ? <><StarOff size={14} /> Unstar</> : <><Star size={14} /> Star</>}
                  </button>
                  <button onClick={() => onArchive(m)}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-surface-50">
                    <Archive size={14} /> {m.isArchived ? 'Unarchive' : 'Archive'}
                  </button>
                  {m.status === 'failed' && (
                    <button onClick={() => onReprocess(m._id)}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-surface-50">
                      <RefreshCw size={14} /> Retry
                    </button>
                  )}
                  <div className="border-t border-slate-100 my-1" />
                  <button onClick={() => onDelete(m._id, m.title)}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                    <Trash2 size={14} /> Delete
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Processing progress bar */}
      {isProcessing && (
        <div className="px-4 pb-3">
          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <motion.div
              className="bg-gradient-to-r from-brand-400 to-brand-600 h-1.5 rounded-full"
              animate={{ width: [`${m.processingProgress || 10}%`, `${Math.min((m.processingProgress || 10) + 5, 95)}%`] }}
              transition={{ duration: 2, repeat: Infinity, repeatType: 'reverse' }}
            />
          </div>
        </div>
      )}
    </motion.div>
  );
}

/* ── Empty state ─────────────────────────────────────────────── */
function EmptyState({ hasFilters }) {
  return (
    <div className="card flex flex-col items-center py-16 text-center">
      <div className="w-14 h-14 bg-brand-50 rounded-2xl flex items-center justify-center mb-4">
        <Mic size={26} className="text-brand-300" />
      </div>
      <p className="text-base font-semibold text-slate-700">
        {hasFilters ? 'No matching meetings' : 'No meetings yet'}
      </p>
      <p className="text-sm text-slate-400 mt-1.5 mb-5">
        {hasFilters
          ? 'Try a different search or filter'
          : 'Upload your first recording to get started'}
      </p>
      {!hasFilters && (
        <Link to="/upload" className="btn-primary">
          <Upload size={15} /> Upload Meeting
        </Link>
      )}
    </div>
  );
}
