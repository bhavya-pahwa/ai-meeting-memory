const { v4: uuidv4 } = require('uuid');
const Meeting = require('../models/Meeting');
const ChatMessage = require('../models/ChatMessage');
const { retrieveRelevantChunks } = require('../ai/embeddings.service');
const { chat } = require('../ai/gemini.service');
const { successResponse, errorResponse } = require('../utils/apiResponse');
const logger = require('../utils/logger');

/**
 * RAG Chat: answer a question grounded in meeting context
 */
const sendMessage = async (req, res, next) => {
  try {
    const { message, sessionId, meetingId } = req.body;
    const session = sessionId || uuidv4();

    // Validate meeting access if scoped
    let meetingTitle = null;
    if (meetingId) {
      const meeting = await Meeting.findOne({ _id: meetingId, userId: req.userId });
      if (!meeting) return errorResponse(res, 'Meeting not found.', 404);
      if (meeting.status !== 'completed') {
        return errorResponse(res, 'Meeting is still being processed.', 400);
      }
      meetingTitle = meeting.title;
    }

    // Save user message
    await ChatMessage.create({
      userId: req.userId,
      meetingId: meetingId || null,
      sessionId: session,
      role: 'user',
      content: message,
    });

    // ── RAG Retrieval ──────────────────────────────────────────────────────────
    let retrievedChunks = [];

    try {
      retrievedChunks = await retrieveRelevantChunks(
        message,
        req.userId.toString(),
        meetingId || null,
        6
      );
    } catch (err) {
      logger.warn('Vector retrieval failed, falling back to text search:', err.message);
      retrievedChunks = await fallbackTextSearch(message, req.userId, meetingId);
    }

    // ── Get conversation history ───────────────────────────────────────────────
    const history = await ChatMessage.find({
      userId: req.userId,
      sessionId: session,
    })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    const conversationHistory = history
      .reverse()
      .slice(0, -1) // exclude just-saved message
      .map(m => ({ role: m.role, content: m.content }));

    // ── Generate AI Response ──────────────────────────────────────────────────
    const aiResponse = await chat(
      message,
      retrievedChunks,
      conversationHistory,
      meetingTitle
    );

    // Save assistant message
    const assistantMessage = await ChatMessage.create({
      userId: req.userId,
      meetingId: meetingId || null,
      sessionId: session,
      role: 'assistant',
      content: aiResponse.answer,
      retrievedChunks: retrievedChunks.map(c => ({
        meetingId: c.meetingId,
        meetingTitle: c.meetingTitle,
        text: c.text.substring(0, 300),
        relevanceScore: c.relevanceScore,
      })),
      tokensUsed: aiResponse.tokensUsed || 0,
      model: aiResponse.model,
      latencyMs: aiResponse.latencyMs,
    });

    return successResponse(res, {
      sessionId: session,
      message: {
        id: assistantMessage._id,
        content: aiResponse.answer,
        role: 'assistant',
        sources: retrievedChunks.length > 0
          ? retrievedChunks.slice(0, 3).map(c => ({
              meetingTitle: c.meetingTitle,
              excerpt: c.text.substring(0, 150) + '...',
              relevanceScore: Math.round(c.relevanceScore * 100),
            }))
          : [],
        latencyMs: aiResponse.latencyMs,
        createdAt: assistantMessage.createdAt,
      },
    });

  } catch (error) {
    next(error);
  }
};

/**
 * Get chat history for a session
 */
const getChatHistory = async (req, res, next) => {
  try {
    const { sessionId, meetingId } = req.query;

    const query = { userId: req.userId };
    if (sessionId) query.sessionId = sessionId;
    if (meetingId) query.meetingId = meetingId;

    const messages = await ChatMessage.find(query)
      .select('role content retrievedChunks createdAt sessionId meetingId latencyMs')
      .sort({ createdAt: 1 })
      .limit(100);

    return successResponse(res, { messages, count: messages.length });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all chat sessions for user
 */
const getSessions = async (req, res, next) => {
  try {
    const sessions = await ChatMessage.aggregate([
      { $match: { userId: req.userId, role: 'user' } },
      {
        $group: {
          _id: '$sessionId',
          meetingId: { $first: '$meetingId' },
          lastMessage: { $last: '$content' },
          messageCount: { $sum: 1 },
          lastActivity: { $max: '$createdAt' },
        },
      },
      { $sort: { lastActivity: -1 } },
      { $limit: 20 },
    ]);

    return successResponse(res, { sessions });
  } catch (error) {
    next(error);
  }
};

/**
 * Text-based fallback retrieval when ChromaDB is unavailable
 */
const fallbackTextSearch = async (query, userId, meetingId) => {
  const meetingQuery = { userId, status: 'completed' };
  if (meetingId) meetingQuery._id = meetingId;

  const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const regexes = keywords.map(k => new RegExp(k, 'i'));

  const meetings = await Meeting.find({
    ...meetingQuery,
    $or: [
      { 'transcript.fullText': { $in: regexes } },
      { 'analysis.executiveSummary': { $in: regexes } },
    ],
  })
    .select('title transcript.fullText analysis.executiveSummary analysis.actionItems analysis.decisions')
    .limit(3);

  return meetings.map(m => ({
    text: `${m.analysis.executiveSummary}\n\n${m.transcript.fullText?.substring(0, 800) || ''}`,
    meetingId: m._id.toString(),
    meetingTitle: m.title,
    relevanceScore: 0.7,
  }));
};

module.exports = { sendMessage, getChatHistory, getSessions };
