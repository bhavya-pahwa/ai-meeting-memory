const { getCollection, isChromaAvailable } = require('../config/chroma');
const { generateEmbedding } = require('./gemini.service');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

const CHUNK_SIZE = 500; // words per chunk
const CHUNK_OVERLAP = 50; // word overlap between chunks

/**
 * Split transcript into overlapping chunks for better retrieval
 */
const chunkTranscript = (text, metadata = {}) => {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks = [];
  let i = 0;

  while (i < words.length) {
    const chunkWords = words.slice(i, i + CHUNK_SIZE);
    const chunkText = chunkWords.join(' ');

    if (chunkText.trim()) {
      chunks.push({
        id: uuidv4(),
        text: chunkText,
        metadata: {
          ...metadata,
          chunkIndex: chunks.length,
          wordStart: i,
          wordEnd: Math.min(i + CHUNK_SIZE, words.length),
          charCount: chunkText.length,
        },
      });
    }

    i += CHUNK_SIZE - CHUNK_OVERLAP;
  }

  return chunks;
};

/**
 * Store meeting embeddings in ChromaDB
 */
const storeMeetingEmbeddings = async (meetingId, userId, transcript, analysisData, meetingTitle) => {
  if (!isChromaAvailable()) {
    logger.warn('ChromaDB not available, skipping embedding storage');
    return { stored: false, chromaIds: [] };
  }

  try {
    const collection = getCollection();

    // Build rich text for embedding (transcript + analysis)
    const enrichedText = buildEnrichedText(transcript, analysisData, meetingTitle);

    // Chunk the text
    const chunks = chunkTranscript(enrichedText, {
      meetingId: meetingId.toString(),
      userId: userId.toString(),
      meetingTitle,
      type: 'transcript',
    });

    if (chunks.length === 0) {
      logger.warn(`No chunks generated for meeting ${meetingId}`);
      return { stored: false, chromaIds: [] };
    }

    // Generate embeddings for all chunks
    logger.info(`Generating embeddings for ${chunks.length} chunks...`);

    const embeddings = [];
    for (const chunk of chunks) {
      try {
        const embedding = await generateEmbedding(chunk.text);
        embeddings.push(embedding);
      } catch (err) {
        logger.error(`Embedding failed for chunk ${chunk.id}:`, err.message);
        embeddings.push(null);
      }
    }

    // Filter out failed embeddings
    const validChunks = chunks.filter((_, i) => embeddings[i] !== null);
    const validEmbeddings = embeddings.filter(e => e !== null);

    if (validChunks.length === 0) {
      throw new Error('All embedding generations failed');
    }

    // Store in ChromaDB
    await collection.add({
      ids: validChunks.map(c => c.id),
      embeddings: validEmbeddings,
      documents: validChunks.map(c => c.text),
      metadatas: validChunks.map(c => c.metadata),
    });

    logger.info(`Stored ${validChunks.length} embeddings for meeting ${meetingId}`);

    return {
      stored: true,
      chromaIds: validChunks.map(c => c.id),
      embeddingModel: 'text-embedding-004',
    };
  } catch (error) {
    logger.error('Failed to store embeddings:', error.message);
    return { stored: false, chromaIds: [] };
  }
};

/**
 * Retrieve relevant chunks for a query (RAG retrieval)
 */
const retrieveRelevantChunks = async (query, userId, meetingId = null, topK = 5) => {
  if (!isChromaAvailable()) {
    logger.warn('ChromaDB not available, using fallback retrieval');
    return [];
  }

  try {
    const collection = getCollection();

    // Generate query embedding
    const queryEmbedding = await generateEmbedding(query);

    // Build filter
    const where = { userId: userId.toString() };
    if (meetingId) {
      where.meetingId = meetingId.toString();
    }

    // Query ChromaDB
    const results = await collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: topK,
      where,
      include: ['documents', 'metadatas', 'distances'],
    });

    if (!results.documents?.[0]?.length) return [];

    // Format results
    return results.documents[0].map((doc, i) => ({
      text: doc,
      metadata: results.metadatas[0][i],
      meetingId: results.metadatas[0][i]?.meetingId,
      meetingTitle: results.metadatas[0][i]?.meetingTitle || 'Meeting',
      relevanceScore: 1 - (results.distances[0][i] || 0), // Convert distance to similarity
    }));
  } catch (error) {
    logger.error('Retrieval failed:', error.message);
    return [];
  }
};

/**
 * Delete meeting embeddings from ChromaDB
 */
const deleteMeetingEmbeddings = async (chromaIds) => {
  if (!isChromaAvailable() || !chromaIds?.length) return;

  try {
    const collection = getCollection();
    await collection.delete({ ids: chromaIds });
    logger.info(`Deleted ${chromaIds.length} embeddings from ChromaDB`);
  } catch (error) {
    logger.error('Failed to delete embeddings:', error.message);
  }
};

/**
 * Build enriched text combining transcript and analysis for better embedding
 */
const buildEnrichedText = (transcript, analysis, title) => {
  const parts = [
    `Meeting: ${title}`,
    `Summary: ${analysis?.executiveSummary || ''}`,
    `Transcript: ${transcript}`,
  ];

  if (analysis?.actionItems?.length) {
    parts.push(`Action Items: ${analysis.actionItems.map(a => `${a.assignee}: ${a.task}`).join('. ')}`);
  }

  if (analysis?.decisions?.length) {
    parts.push(`Decisions: ${analysis.decisions.map(d => d.decision).join('. ')}`);
  }

  if (analysis?.keyTopics?.length) {
    parts.push(`Topics: ${analysis.keyTopics.map(t => t.title).join(', ')}`);
  }

  return parts.join('\n\n');
};

module.exports = {
  storeMeetingEmbeddings,
  retrieveRelevantChunks,
  deleteMeetingEmbeddings,
  chunkTranscript,
};
