/**
 * Format seconds into MM:SS or H:MM:SS
 */
export const formatDuration = (seconds) => {
  if (!seconds || seconds === 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
};

/**
 * Format bytes to human-readable size
 */
export const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * Get Tailwind badge class for meeting type
 */
export const getMeetingTypeColor = (type) => {
  const map = {
    standup:    'badge-green',
    planning:   'badge-purple',
    review:     'badge-blue',
    brainstorm: 'badge-yellow',
    interview:  'badge-gray',
    general:    'badge-gray',
  };
  return map[type] || 'badge-gray';
};

/**
 * Get priority display config
 */
export const getPriorityConfig = (priority) => {
  const map = {
    critical: { label: 'Critical', dot: 'bg-red-500',    badge: 'badge-red',    text: 'text-red-700'    },
    high:     { label: 'High',     dot: 'bg-orange-400', badge: 'badge-red',    text: 'text-orange-700' },
    medium:   { label: 'Medium',   dot: 'bg-amber-400',  badge: 'badge-yellow', text: 'text-amber-700'  },
    low:      { label: 'Low',      dot: 'bg-green-400',  badge: 'badge-green',  text: 'text-green-700'  },
  };
  return map[priority] || map.medium;
};

export const getPriorityClass = (priority) => getPriorityConfig(priority).badge;

/**
 * Get status display config
 */
export const getStatusConfig = (status) => {
  const map = {
    uploading:    { label: 'Uploading',    color: 'bg-slate-100 text-slate-600',   dot: 'bg-slate-400' },
    transcribing: { label: 'Transcribing', color: 'bg-sky-100 text-sky-700',       dot: 'bg-sky-500 animate-pulse' },
    analyzing:    { label: 'Analyzing',    color: 'bg-violet-100 text-violet-700', dot: 'bg-violet-500 animate-pulse' },
    embedding:    { label: 'Embedding',    color: 'bg-indigo-100 text-indigo-700', dot: 'bg-indigo-500 animate-pulse' },
    completed:    { label: 'Completed',    color: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
    failed:       { label: 'Failed',       color: 'bg-red-100 text-red-700',       dot: 'bg-red-500' },
  };
  return map[status] || map.uploading;
};

/**
 * Get action item status config
 */
export const getActionStatusConfig = (status) => {
  const map = {
    pending:     { label: 'Pending',     color: 'badge-yellow' },
    in_progress: { label: 'In Progress', color: 'badge-blue'   },
    completed:   { label: 'Done',        color: 'badge-green'  },
    cancelled:   { label: 'Cancelled',   color: 'badge-gray'   },
  };
  return map[status] || map.pending;
};

/**
 * Truncate text with ellipsis
 */
export const truncate = (text, maxLength = 100) => {
  if (!text) return '';
  return text.length > maxLength ? text.slice(0, maxLength) + '...' : text;
};

/**
 * Debounce helper
 */
export const debounce = (fn, delay) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

/**
 * Generate avatar initials
 */
export const getInitials = (name = '') => {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
};

/**
 * Sentiment color class
 */
export const getSentimentColor = (sentiment) => {
  const map = {
    positive: 'text-emerald-600',
    negative: 'text-red-600',
    neutral:  'text-slate-500',
    mixed:    'text-amber-600',
  };
  return map[sentiment] || 'text-slate-500';
};

/**
 * Group array by key
 */
export const groupBy = (arr, key) =>
  arr.reduce((acc, item) => {
    const k = typeof key === 'function' ? key(item) : item[key];
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {});

/**
 * Format date nicely
 */
export const formatDate = (date, includeTime = false) => {
  if (!date) return '';
  const d = new Date(date);
  const opts = { month: 'short', day: 'numeric', year: 'numeric' };
  if (includeTime) { opts.hour = '2-digit'; opts.minute = '2-digit'; }
  return d.toLocaleDateString('en-US', opts);
};

/**
 * Clamp value between min and max
 */
export const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
