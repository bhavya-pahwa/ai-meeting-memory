const Meeting = require('../models/Meeting');
const User = require('../models/User');
const { transcribe } = require('./whisper.service');
const { analyze } = require('./gemini.service');
const { storeMeetingEmbeddings } = require('./embeddings.service');
const logger = require('../utils/logger');

/**
 * Full meeting processing pipeline:
 * Upload → Transcribe → Analyze → Embed → Complete
 */
const processMeeting = async (meetingId) => {
  let meeting;

  try {
    meeting = await Meeting.findById(meetingId);
    if (!meeting) throw new Error(`Meeting ${meetingId} not found`);

    logger.info(`🎯 Starting pipeline for meeting: ${meeting.title} [${meetingId}]`);

    // ── Step 1: Transcription ────────────────────────────────────────────────
    await updateStatus(meetingId, 'transcribing', 10);
    logger.info(`📝 Step 1/3: Transcribing audio...`);

    const transcriptResult = await transcribe(meeting.file.path);

    await Meeting.findByIdAndUpdate(meetingId, {
      'transcript.fullText': transcriptResult.fullText,
      'transcript.segments': transcriptResult.segments,
      'transcript.language': transcriptResult.language,
      'transcript.wordCount': transcriptResult.wordCount,
      duration: transcriptResult.duration,
      transcribedAt: new Date(),
      processingProgress: 40,
    });

    logger.info(`✅ Transcription done. ${transcriptResult.wordCount} words, ${transcriptResult.segments.length} segments`);

    // ── Step 2: AI Analysis ──────────────────────────────────────────────────
    await updateStatus(meetingId, 'analyzing', 45);
    logger.info(`🧠 Step 2/3: Analyzing with Gemini...`);

    const analysisResult = await analyze(transcriptResult.fullText, meeting.title);

    await Meeting.findByIdAndUpdate(meetingId, {
      'analysis.executiveSummary': analysisResult.executiveSummary || '',
      'analysis.detailedSummary': analysisResult.detailedSummary || '',
      'analysis.keyTopics': analysisResult.keyTopics || [],
      'analysis.decisions': analysisResult.decisions || [],
      'analysis.actionItems': analysisResult.actionItems || [],
      'analysis.participants': analysisResult.participants || [],
      'analysis.sentiment': analysisResult.sentiment || { overall: 'neutral', score: 0 },
      'analysis.meetingType': analysisResult.meetingType || 'general',
      'analysis.followUpRequired': analysisResult.followUpRequired || false,
      'analysis.nextMeetingDate': analysisResult.nextMeetingDate || null,
      analyzedAt: new Date(),
      processingProgress: 70,
    });

    logger.info(`✅ Analysis done. ${analysisResult.actionItems?.length || 0} action items, ${analysisResult.decisions?.length || 0} decisions`);

    // ── Step 3: Embeddings ───────────────────────────────────────────────────
    await updateStatus(meetingId, 'embedding', 75);
    logger.info(`🔢 Step 3/3: Generating and storing embeddings...`);

    const embeddingResult = await storeMeetingEmbeddings(
      meetingId,
      meeting.userId,
      transcriptResult.fullText,
      analysisResult,
      meeting.title
    );

    // ── Complete ─────────────────────────────────────────────────────────────
    const finalMeeting = await Meeting.findByIdAndUpdate(
      meetingId,
      {
        status: 'completed',
        processingProgress: 100,
        completedAt: new Date(),
        'embeddings.stored': embeddingResult.stored,
        'embeddings.chromaIds': embeddingResult.chromaIds || [],
        'embeddings.embeddingModel': embeddingResult.embeddingModel || 'text-embedding-004',
      },
      { new: true }
    );

    // Update user stats
    await User.findByIdAndUpdate(meeting.userId, {
      $inc: {
        'stats.totalMeetings': 1,
        'stats.totalDuration': transcriptResult.duration,
        'stats.totalActionItems': analysisResult.actionItems?.length || 0,
      },
      'lastLogin': new Date(),
    });

    logger.info(`🎉 Pipeline complete for meeting: ${meeting.title}`);
    return finalMeeting;

  } catch (error) {
    logger.error(`❌ Pipeline failed for meeting ${meetingId}:`, error.message);

    await Meeting.findByIdAndUpdate(meetingId, {
      status: 'failed',
      processingError: error.message,
      processingProgress: 0,
    });

    throw error;
  }
};

const updateStatus = async (meetingId, status, progress) => {
  await Meeting.findByIdAndUpdate(meetingId, { status, processingProgress: progress });
};

module.exports = { processMeeting };
