import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Mic, Clock, CheckSquare, AlertCircle, TrendingUp, Upload, ArrowRight, Loader } from 'lucide-react';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { dashboardAPI } from '../services/api';
import useAuthStore from '../store/authStore';
import { formatDuration, getPriorityClass, getMeetingTypeColor } from '../utils/helpers';

const StatCard = ({ label, value, icon: Icon, color, sub }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    className="card p-5"
  >
    <div className="flex items-center justify-between mb-3">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
        <Icon size={18} />
      </div>
    </div>
    <p className="text-3xl font-bold text-slate-900">{value}</p>
    {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
  </motion.div>
);

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => dashboardAPI.get(),
    refetchInterval: 30000,
  });

  const stats = data?.data?.stats || {};
  const recentMeetings = data?.data?.recentMeetings || [];
  const actionItems = data?.data?.topPendingActionItems || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader className="w-6 h-6 animate-spin text-brand-500" />
      </div>
    );
  }

  const totalHours = Math.round((stats.totalDurationSeconds || 0) / 3600 * 10) / 10;
  const actionCompletion = stats.totalActionItems > 0
    ? Math.round((stats.completedActionItems / stats.totalActionItems) * 100)
    : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="page-title">
          Good {getTimeOfDay()}, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-sm text-slate-500 mt-1">Here's what's happening with your meetings</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Meetings" value={stats.totalMeetings || 0}
          icon={Mic} color="bg-brand-100 text-brand-600"
          sub={`${stats.completedMeetings || 0} completed`} />
        <StatCard label="Hours Recorded" value={totalHours}
          icon={Clock} color="bg-emerald-100 text-emerald-600"
          sub="across all meetings" />
        <StatCard label="Action Items" value={stats.pendingActionItems || 0}
          icon={AlertCircle} color="bg-amber-100 text-amber-600"
          sub={`${actionCompletion}% complete`} />
        <StatCard label="Processing" value={stats.processingMeetings || 0}
          icon={TrendingUp} color="bg-sky-100 text-sky-600"
          sub="in pipeline now" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Recent meetings */}
        <div className="lg:col-span-2">
          <div className="card">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="section-title">Recent Meetings</h2>
              <Link to="/meetings" className="text-sm text-brand-600 hover:underline font-medium flex items-center gap-1">
                View all <ArrowRight size={14} />
              </Link>
            </div>

            {recentMeetings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center px-6">
                <div className="w-12 h-12 bg-brand-50 rounded-full flex items-center justify-center mb-3">
                  <Mic size={22} className="text-brand-400" />
                </div>
                <p className="text-sm font-medium text-slate-700">No meetings yet</p>
                <p className="text-xs text-slate-400 mt-1">Upload your first recording to get started</p>
                <Link to="/upload" className="btn-primary mt-4">
                  <Upload size={15} /> Upload Meeting
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {recentMeetings.map((meeting) => (
                  <Link
                    key={meeting._id}
                    to={`/meetings/${meeting._id}`}
                    className="flex items-start gap-4 p-4 hover:bg-surface-50 transition-colors group"
                  >
                    <div className="w-10 h-10 rounded-lg bg-brand-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Mic size={17} className="text-brand-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate group-hover:text-brand-700">
                        {meeting.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                        {meeting.analysis?.executiveSummary || 'Processing...'}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className={`badge ${getMeetingTypeColor(meeting.analysis?.meetingType)}`}>
                          {meeting.analysis?.meetingType || 'general'}
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatDistanceToNow(new Date(meeting.createdAt), { addSuffix: true })}
                        </span>
                        {meeting.duration > 0 && (
                          <span className="text-xs text-slate-400">{formatDuration(meeting.duration)}</span>
                        )}
                      </div>
                    </div>
                    <ArrowRight size={15} className="text-slate-300 group-hover:text-brand-400 flex-shrink-0 mt-1" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pending action items */}
        <div>
          <div className="card">
            <div className="flex items-center justify-between p-5 border-b border-slate-100">
              <h2 className="section-title">Action Items</h2>
              <span className="badge-yellow">{actionItems.length} pending</span>
            </div>

            {actionItems.length === 0 ? (
              <div className="py-10 text-center px-4">
                <CheckSquare size={28} className="mx-auto text-slate-200 mb-2" />
                <p className="text-sm text-slate-500">All caught up!</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50 max-h-[420px] overflow-y-auto">
                {actionItems.map((item) => (
                  <Link
                    key={item.id}
                    to={`/meetings/${item.meetingId}`}
                    className="block p-4 hover:bg-surface-50 transition-colors"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className={`flex-shrink-0 w-1.5 h-1.5 rounded-full mt-1.5 ${
                        item.priority === 'critical' ? 'bg-red-500' :
                        item.priority === 'high' ? 'bg-orange-400' :
                        item.priority === 'medium' ? 'bg-amber-400' : 'bg-green-400'
                      }`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-800 line-clamp-2">{item.task}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-slate-400">@{item.assignee}</span>
                          {item.deadline && (
                            <span className="text-xs text-amber-600">Due: {item.deadline}</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">{item.meetingTitle}</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
