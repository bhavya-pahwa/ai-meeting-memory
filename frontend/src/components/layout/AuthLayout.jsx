import { Outlet } from 'react-router-dom';
import { Brain } from 'lucide-react';
import { motion } from 'framer-motion';

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-slate-50 flex flex-col items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-brand-600 rounded-xl mb-4 shadow-lg shadow-brand-200">
            <Brain size={24} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">AI Meeting Memory</h1>
          <p className="text-sm text-slate-500 mt-1">Your intelligent meeting assistant</p>
        </div>

        <Outlet />
      </motion.div>

      <p className="mt-8 text-xs text-slate-400">
        Powered by Gemini AI · Whisper STT · ChromaDB
      </p>
    </div>
  );
}
