import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { Upload, FileAudio, X, CheckCircle, AlertCircle, Mic, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { meetingsAPI } from '../services/api';
import { formatFileSize } from '../utils/helpers';

const ACCEPTED = {
  'audio/mpeg': ['.mp3'],
  'audio/wav': ['.wav'],
  'audio/x-wav': ['.wav'],
  'audio/mp4': ['.m4a'],
  'audio/x-m4a': ['.m4a'],
  'video/mp4': ['.mp4'],
  'video/quicktime': ['.mov'],
  'audio/ogg': ['.ogg'],
  'audio/webm': ['.webm'],
  'video/webm': ['.webm'],
};

const MAX_SIZE_MB = 200;
const MAX_SIZE = MAX_SIZE_MB * 1024 * 1024;

const PIPELINE_STEPS = [
  { emoji: '🎙️', step: 'Transcribed',   desc: 'Whisper AI converts audio to accurate text' },
  { emoji: '🧠', step: 'Analyzed',       desc: 'Gemini extracts decisions, action items & summaries' },
  { emoji: '🔢', step: 'Embedded',       desc: 'Chunks stored in ChromaDB as semantic vectors' },
  { emoji: '💬', step: 'Queryable',      desc: 'Ask questions via RAG-powered AI chat' },
];

export default function UploadPage() {
  const navigate  = useNavigate();
  const [file,    setFile]    = useState(null);
  const [form,    setForm]    = useState({ title: '', description: '', date: '' });
  const [uploading, setUploading] = useState(false);
  const [progress,  setProgress]  = useState(0);
  const [error,     setError]     = useState('');

  /* ── Dropzone ───────────────────────────────────────────────── */
  const onDrop = useCallback((accepted, rejected) => {
    setError('');
    if (rejected.length) {
      const code = rejected[0].errors[0].code;
      if (code === 'file-too-large')     return setError(`File exceeds ${MAX_SIZE_MB} MB limit.`);
      if (code === 'file-invalid-type')  return setError('Unsupported format. Use MP3, WAV, MP4, M4A, MOV, OGG or WebM.');
      return setError(rejected[0].errors[0].message);
    }
    if (accepted.length) {
      const f = accepted[0];
      setFile(f);
      if (!form.title)
        setForm(p => ({ ...p, title: f.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ') }));
    }
  }, [form.title]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: ACCEPTED, maxSize: MAX_SIZE, multiple: false,
  });

  /* ── Submit ─────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file)              return setError('Please select a file first.');
    if (!form.title.trim()) return setError('Meeting title is required.');

    setUploading(true); setError('');

    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      if (form.date) fd.append('date', form.date);

      const res = await meetingsAPI.upload(fd, setProgress);
      toast.success('Upload successful! AI processing started.');
      navigate(`/meetings/${res.data.meetingId}`);
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.');
      setUploading(false);
      setProgress(0);
    }
  };

  /* ── UI ─────────────────────────────────────────────────────── */
  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="page-title">Upload Meeting</h1>
        <p className="text-sm text-slate-500 mt-1">
          AI will transcribe, analyze, and extract insights automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">

        {/* ── Drop zone ── */}
        <div
          {...getRootProps()}
          className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200
            ${isDragActive ? 'border-brand-400 bg-brand-50 scale-[1.01]' : 'border-slate-200 hover:border-brand-300 hover:bg-surface-50'}
            ${file ? 'border-emerald-300 bg-emerald-50' : ''}`}
        >
          <input {...getInputProps()} />
          <AnimatePresence mode="wait">
            {file ? (
              <motion.div key="file" initial={{ opacity:0, scale:0.95 }} animate={{ opacity:1, scale:1 }}
                className="flex items-center justify-center gap-4">
                <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center shrink-0">
                  <FileAudio size={22} className="text-emerald-600" />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{formatFileSize(file.size)}</p>
                  <p className="text-xs text-emerald-600 mt-0.5 flex items-center gap-1">
                    <CheckCircle size={12} /> Ready to upload
                  </p>
                </div>
                <button type="button" onClick={(e) => { e.stopPropagation(); setFile(null); setForm(p => ({ ...p, title: '' })); }}
                  className="ml-2 p-1.5 hover:bg-white rounded-lg text-slate-400 hover:text-slate-600 shrink-0">
                  <X size={16} />
                </button>
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity:0 }} animate={{ opacity:1 }}>
                <div className="w-14 h-14 bg-brand-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  {isDragActive
                    ? <Upload size={26} className="text-brand-500 animate-bounce" />
                    : <Mic    size={26} className="text-brand-400" />}
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  {isDragActive ? 'Drop the file here' : 'Drag & drop your meeting recording'}
                </p>
                <p className="text-xs text-slate-400 mt-1.5">or click to browse files</p>
                <p className="text-xs text-slate-300 mt-3">
                  MP3 · WAV · MP4 · M4A · MOV · OGG · WebM — up to {MAX_SIZE_MB} MB
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ── Error ── */}
        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:'auto' }} exit={{ opacity:0, height:0 }}
              className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Title ── */}
        <div>
          <label className="label">Meeting Title <span className="text-red-400">*</span></label>
          <input type="text" className="input" placeholder="e.g. Q3 Product Planning"
            value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
        </div>

        {/* ── Description ── */}
        <div>
          <label className="label">
            Description <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <textarea className="input resize-none" rows={3}
            placeholder="Context for the AI — team names, project background, etc."
            value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        </div>

        {/* ── Date ── */}
        <div>
          <label className="label">Meeting Date <span className="text-slate-400 font-normal">(optional)</span></label>
          <input type="datetime-local" className="input"
            value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
        </div>

        {/* ── Progress ── */}
        <AnimatePresence>
          {uploading && (
            <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} className="space-y-2">
              <div className="flex justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
                  {progress < 100 ? `Uploading…` : 'Starting AI pipeline…'}
                </span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <motion.div className="bg-gradient-to-r from-brand-500 to-brand-600 h-2 rounded-full"
                  initial={{ width: '0%' }} animate={{ width: `${progress}%` }} transition={{ duration: 0.3 }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Pipeline explainer ── */}
        <div className="bg-brand-50 border border-brand-100 rounded-xl p-4">
          <p className="text-xs font-semibold text-brand-800 mb-3 flex items-center gap-1.5">
            <Info size={13} /> What happens after upload
          </p>
          <div className="space-y-2.5">
            {PIPELINE_STEPS.map(({ emoji, step, desc }) => (
              <div key={step} className="flex items-start gap-3">
                <span className="text-base shrink-0 mt-0.5">{emoji}</span>
                <div>
                  <span className="text-xs font-semibold text-brand-800">{step}</span>
                  <span className="text-xs text-brand-600"> — {desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Submit ── */}
        <button type="submit" disabled={uploading || !file} className="btn-primary w-full justify-center py-3 text-base">
          {uploading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              {progress < 100 ? `Uploading ${progress}%` : 'Processing…'}
            </span>
          ) : (
            <span className="flex items-center gap-2"><Upload size={17} /> Upload & Analyze</span>
          )}
        </button>
      </form>
    </div>
  );
}
