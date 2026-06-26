const Meeting = require('../models/Meeting');
const { retrieveRelevantChunks } = require('../ai/embeddings.service');
const { expandSearchQuery } = require('../ai/gemini.service');
const { successResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

/**
 * Semantic search across all user's meetings
 */
const semanticSearch = async (req, res, next) => {
  try {
    const { q, limit = 10 } = req.query;

    if (!q?.trim()) {
      return res.status(400).json({ success: false, message: 'Query required' });
    }

    // Expand query with AI for better semantic matching
    let expandedQuery = q;
    try {
      expandedQuery = await expandSearchQuery(q);
    } catch (e) {
      logger.warn('Query expansion failed, using original:', e.message);
    }

    // Vector search
    let vectorResults = [];
    try {
      vectorResults = await retrieveRelevantChunks(
        expandedQuery,
        req.userId.toString(),
        null,
        parseInt(limit)
      );
    } catch (err) {
      logger.warn('Vector search failed:', err.message);
    }

    // Group results by meeting
    const meetingMap = new Map();

    for (const chunk of vectorResults) {
      const mid = chunk.meetingId;
      if (!meetingMap.has(mid)) {
        meetingMap.set(mid, {
          meetingId: mid,
          meetingTitle: chunk.meetingTitle,
          score: chunk.relevanceScore,
          excerpts: [],
        });
      }
      const entry = meetingMap.get(mid);
      entry.score = Math.max(entry.score, chunk.relevanceScore);
      entry.excerpts.push({
        text: chunk.text.substring(0, 250),
        score: chunk.relevanceScore,
      });
    }

    // Enrich with meeting metadata
    const meetingIds = [...meetingMap.keys()];
    const meetings = meetingIds.length > 0
      ? await Meeting.find({ _id: { $in: meetingIds }, userId: req.userId })
          .select('title date status analysis.executiveSummary analysis.actionItems duration file.format')
          .lean()
      : [];

    const meetingMeta = Object.fromEntries(meetings.map(m => [m._id.toString(), m]));

    const results = [...meetingMap.values()]
      .filter(r => meetingMeta[r.meetingId])
      .sort((a, b) => b.score - a.score)
      .map(r => ({
        ...r,
        score: Math.round(r.score * 100),
        metadata: meetingMeta[r.meetingId],
      }));

    // Fallback: MongoDB text search if no vector results
    if (results.length === 0) {
      const textResults = await Meeting.find({
        userId: req.userId,
        status: 'completed',
        $text: { $search: q },
      })
        .select('title date analysis.executiveSummary analysis.actionItems duration file.format')
        .sort({ score: { $meta: 'textScore' } })
        .limit(parseInt(limit))
        .lean();

      return successResponse(res, {
        query: q,
        results: textResults.map(m => ({
          meetingId: m._id,
          meetingTitle: m.title,
          score: 70,
          excerpts: [{ text: m.analysis?.executiveSummary || '', score: 0.7 }],
          metadata: m,
        })),
        count: textResults.length,
        searchType: 'text',
      });
    }

    return successResponse(res, {
      query: q,
      expandedQuery: expandedQuery !== q ? expandedQuery : null,
      results,
      count: results.length,
      searchType: 'semantic',
    });

  } catch (error) {
    next(error);
  }
};

/**
 * Full-text search with filters
 */
const textSearch = async (req, res, next) => {
  try {
    const { q, status, dateFrom, dateTo, page = 1, limit = 10 } = req.query;

    const query = { userId: req.userId };
    if (status) query.status = status;
    if (dateFrom || dateTo) {
      query.date = {};
      if (dateFrom) query.date.$gte = new Date(dateFrom);
      if (dateTo) query.date.$lte = new Date(dateTo);
    }

    if (q) {
      query.$or = [
        { title: { $regex: q, $options: 'i' } },
        { 'analysis.executiveSummary': { $regex: q, $options: 'i' } },
        { 'transcript.fullText': { $regex: q, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [meetings, total] = await Promise.all([
      Meeting.find(query)
        .select('title date status duration analysis.executiveSummary analysis.meetingType file.format')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Meeting.countDocuments(query),
    ]);

    return successResponse(res, {
      results: meetings,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { semanticSearch, textSearch };
