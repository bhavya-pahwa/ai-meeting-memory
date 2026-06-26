const mongoose = require('mongoose');

// ─── Sub-schemas ──────────────────────────────────────────────────────────────
const actionItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  task: { type: String, required: true },
  assignee: { type: String, default: 'Unassigned' },
  deadline: { type: String, default: null },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium',
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'cancelled'],
    default: 'pending',
  },
  context: { type: String, default: '' },
});

const decisionSchema = new mongoose.Schema({
  id: { type: String, required: true },
  decision: { type: String, required: true },
  rationale: { type: String, default: '' },
  madeBy: { type: String, default: 'Team' },
  impact: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
});

const topicSchema = new mongoose.Schema({
  title: { type: String, required: true },
  summary: { type: String, default: '' },
  duration: { type: String, default: '' },
  speakers: [{ type: String }],
});

const participantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  role: { type: String, default: '' },
  speakingTime: { type: String, default: '' },
});

const transcriptSegmentSchema = new mongoose.Schema({
  speaker: { type: String, default: 'Unknown' },
  text: { type: String, required: true },
  startTime: { type: Number, default: 0 },
  endTime: { type: Number, default: 0 },
  confidence: { type: Number, default: 1.0 },
});

// ─── Main Meeting Schema ───────────────────────────────────────────────────────
const meetingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    date: {
      type: Date,
      default: Date.now,
    },
    duration: {
      type: Number, // seconds
      default: 0,
    },

    // ─── File Info ────────────────────────────────────────────────────────────
    file: {
      originalName: { type: String, required: true },
      storedName: { type: String, required: true },
      path: { type: String, required: true },
      mimeType: { type: String, required: true },
      size: { type: Number, required: true }, // bytes
      format: { type: String, required: true }, // mp3, wav, mp4, m4a
    },

    // ─── Processing Status ────────────────────────────────────────────────────
    status: {
      type: String,
      enum: ['uploading', 'transcribing', 'analyzing', 'embedding', 'completed', 'failed'],
      default: 'uploading',
    },
    processingError: { type: String, default: null },
    processingProgress: { type: Number, default: 0 }, // 0-100

    // ─── Transcript ───────────────────────────────────────────────────────────
    transcript: {
      fullText: { type: String, default: '' },
      segments: [transcriptSegmentSchema],
      language: { type: String, default: 'en' },
      wordCount: { type: Number, default: 0 },
    },

    // ─── AI Analysis ─────────────────────────────────────────────────────────
    analysis: {
      executiveSummary: { type: String, default: '' },
      detailedSummary: { type: String, default: '' },
      keyTopics: [topicSchema],
      decisions: [decisionSchema],
      actionItems: [actionItemSchema],
      participants: [participantSchema],
      sentiment: {
        overall: { type: String, enum: ['positive', 'neutral', 'negative', 'mixed'], default: 'neutral' },
        score: { type: Number, min: -1, max: 1, default: 0 },
      },
      meetingType: {
        type: String,
        enum: ['standup', 'planning', 'review', 'brainstorm', 'interview', 'general'],
        default: 'general',
      },
      followUpRequired: { type: Boolean, default: false },
      nextMeetingDate: { type: String, default: null },
    },

    // ─── Vector Embeddings ────────────────────────────────────────────────────
    embeddings: {
      stored: { type: Boolean, default: false },
      chromaIds: [{ type: String }], // IDs in ChromaDB
      embeddingModel: { type: String, default: 'text-embedding-ada-002' },
    },

    // ─── Tags & Organization ─────────────────────────────────────────────────
    tags: [{ type: String, trim: true, lowercase: true }],
    isStarred: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },

    // ─── Timestamps ───────────────────────────────────────────────────────────
    transcribedAt: { type: Date, default: null },
    analyzedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────
meetingSchema.index({ userId: 1, createdAt: -1 });
meetingSchema.index({ userId: 1, status: 1 });
meetingSchema.index({ userId: 1, isArchived: 1 });
meetingSchema.index({ userId: 1, 'analysis.actionItems.status': 1 });
meetingSchema.index({ title: 'text', 'transcript.fullText': 'text', 'analysis.executiveSummary': 'text' });

// ─── Virtuals ─────────────────────────────────────────────────────────────────
meetingSchema.virtual('durationFormatted').get(function () {
  const mins = Math.floor(this.duration / 60);
  const secs = this.duration % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
});

meetingSchema.virtual('fileSizeFormatted').get(function () {
  const bytes = this.file?.size || 0;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
});

meetingSchema.virtual('pendingActionItems').get(function () {
  return this.analysis?.actionItems?.filter(item => item.status === 'pending') || [];
});

module.exports = mongoose.model('Meeting', meetingSchema);
