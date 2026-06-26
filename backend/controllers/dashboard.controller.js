const Meeting = require('../models/Meeting');
const { successResponse } = require('../utils/apiResponse');

const getDashboard = async (req, res, next) => {
  try {
    const userId = req.userId;

    const [
      totalMeetings,
      completedMeetings,
      processingMeetings,
      failedMeetings,
      recentMeetings,
      allActionItems,
    ] = await Promise.all([
      Meeting.countDocuments({ userId }),
      Meeting.countDocuments({ userId, status: 'completed' }),
      Meeting.countDocuments({ userId, status: { $in: ['transcribing', 'analyzing', 'embedding'] } }),
      Meeting.countDocuments({ userId, status: 'failed' }),
      Meeting.find({ userId, status: 'completed' })
        .select('title date duration analysis.executiveSummary analysis.meetingType analysis.actionItems file.format createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Meeting.find({ userId, status: 'completed', 'analysis.actionItems.status': 'pending' })
        .select('title analysis.actionItems date')
        .lean(),
    ]);

    // Flatten and sort action items
    const pendingActionItems = [];
    for (const meeting of allActionItems) {
      for (const item of (meeting.analysis?.actionItems || [])) {
        if (item.status === 'pending') {
          pendingActionItems.push({
            ...item,
            meetingId: meeting._id,
            meetingTitle: meeting.title,
            meetingDate: meeting.date,
          });
        }
      }
    }

    // Sort: critical first, then high, then by deadline
    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    pendingActionItems.sort((a, b) => {
      const pa = priorityOrder[a.priority] ?? 4;
      const pb = priorityOrder[b.priority] ?? 4;
      return pa - pb;
    });

    // Stats
    const totalDuration = await Meeting.aggregate([
      { $match: { userId, status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$duration' } } },
    ]);

    const totalActionItemCount = await Meeting.aggregate([
      { $match: { userId, status: 'completed' } },
      { $unwind: '$analysis.actionItems' },
      { $count: 'total' },
    ]);

    const completedActionItemCount = await Meeting.aggregate([
      { $match: { userId, status: 'completed' } },
      { $unwind: '$analysis.actionItems' },
      { $match: { 'analysis.actionItems.status': 'completed' } },
      { $count: 'total' },
    ]);

    // Meeting types distribution
    const meetingTypeStats = await Meeting.aggregate([
      { $match: { userId, status: 'completed' } },
      { $group: { _id: '$analysis.meetingType', count: { $sum: 1 } } },
    ]);

    return successResponse(res, {
      stats: {
        totalMeetings,
        completedMeetings,
        processingMeetings,
        failedMeetings,
        totalDurationSeconds: totalDuration[0]?.total || 0,
        totalActionItems: totalActionItemCount[0]?.total || 0,
        completedActionItems: completedActionItemCount[0]?.total || 0,
        pendingActionItems: pendingActionItems.length,
      },
      recentMeetings,
      topPendingActionItems: pendingActionItems.slice(0, 10),
      meetingTypes: meetingTypeStats.reduce((acc, t) => {
        acc[t._id || 'general'] = t.count;
        return acc;
      }, {}),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboard };
