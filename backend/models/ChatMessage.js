const mongoose = require('mongoose');

const sourceChunkSchema = new mongoose.Schema({
  meetingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting' },
  meetingTitle: { type: String },
  text: { type: String },
  relevanceScore: { type: Number },
});

const chatMessageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    meetingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      default: null, // null = cross-meeting chat
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: [10000, 'Message too long'],
    },
    // RAG metadata
    retrievedChunks: [sourceChunkSchema],
    tokensUsed: { type: Number, default: 0 },
    model: { type: String, default: 'gemini-1.5-flash' },
    latencyMs: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

chatMessageSchema.index({ userId: 1, sessionId: 1, createdAt: 1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
