const { ChromaClient } = require('chromadb');
const logger = require('../utils/logger');

let chromaClient = null;
let meetingCollection = null;

const COLLECTION_NAME = 'meeting_transcripts';

const initChroma = async () => {
  try {
    chromaClient = new ChromaClient({
      path: `http://${process.env.CHROMA_HOST || 'localhost'}:${process.env.CHROMA_PORT || 8000}`,
    });

    // Test connectivity
    await chromaClient.heartbeat();

    // Get or create the meetings collection
    meetingCollection = await chromaClient.getOrCreateCollection({
      name: COLLECTION_NAME,
      metadata: {
        description: 'Meeting transcript embeddings for RAG',
        'hnsw:space': 'cosine',
      },
    });

    logger.info(`ChromaDB collection "${COLLECTION_NAME}" ready`);
    return meetingCollection;
  } catch (error) {
    logger.warn(`ChromaDB not available: ${error.message}. Vector search will be disabled.`);
    // Non-fatal: app works without ChromaDB (just no semantic search)
    chromaClient = null;
    meetingCollection = null;
  }
};

const getCollection = () => meetingCollection;
const getClient = () => chromaClient;
const isChromaAvailable = () => chromaClient !== null && meetingCollection !== null;

module.exports = { initChroma, getCollection, getClient, isChromaAvailable };
