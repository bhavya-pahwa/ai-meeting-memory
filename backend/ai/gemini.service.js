const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('../utils/logger');

let genAI = null;
let model = null;

const getGeminiModel = () => {
  if (!model) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY not configured');
    }
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  }
  return model;
};

/**
 * Analyze meeting transcript and extract structured insights
 */
const analyzeMeeting = async (transcript, meetingTitle = '') => {
  const gemini = getGeminiModel();

  const prompt = `You are an expert meeting analyst. Analyze the following meeting transcript and extract structured information.

Meeting Title: ${meetingTitle}

TRANSCRIPT:
${transcript}

Respond ONLY with a valid JSON object (no markdown, no backticks) with this exact structure:
{
  "executiveSummary": "2-3 sentence high-level summary for executives",
  "detailedSummary": "Comprehensive 5-7 sentence summary covering all major points",
  "keyTopics": [
    {
      "title": "Topic name",
      "summary": "What was discussed",
      "duration": "estimated time spent",
      "speakers": ["names if mentioned"]
    }
  ],
  "decisions": [
    {
      "id": "d1",
      "decision": "Exact decision made",
      "rationale": "Why this decision was made",
      "madeBy": "Person or team",
      "impact": "high|medium|low"
    }
  ],
  "actionItems": [
    {
      "id": "a1",
      "task": "Specific task description",
      "assignee": "Person responsible",
      "deadline": "Date or timeframe if mentioned, else null",
      "priority": "high|medium|low|critical",
      "status": "pending",
      "context": "Background context for this task"
    }
  ],
  "participants": [
    {
      "name": "Name",
      "role": "Their role if mentioned",
      "speakingTime": "estimated percentage"
    }
  ],
  "sentiment": {
    "overall": "positive|neutral|negative|mixed",
    "score": 0.0
  },
  "meetingType": "standup|planning|review|brainstorm|interview|general",
  "followUpRequired": true,
  "nextMeetingDate": "date if mentioned or null"
}`;

  try {
    const result = await gemini.generateContent(prompt);
    const text = result.response.text();

    // Strip markdown code fences if present
    const cleaned = text.replace(/```json\n?|\n?```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    logger.info('Meeting analysis completed successfully');
    return parsed;
  } catch (error) {
    logger.error('Gemini analysis failed:', error.message);
    throw new Error(`AI analysis failed: ${error.message}`);
  }
};

/**
 * Generate embeddings for text chunks using Gemini
 */
const generateEmbedding = async (text) => {
  if (!genAI) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY not configured');
    }
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }

  try {
    const embeddingModel = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    const result = await embeddingModel.embedContent(text);
    return result.embedding.values;
  } catch (error) {
    logger.error('Embedding generation failed:', error.message);
    throw new Error(`Embedding failed: ${error.message}`);
  }
};

/**
 * RAG Chat: Answer questions using retrieved context
 */
const ragChat = async (question, retrievedChunks, conversationHistory = [], meetingTitle = null) => {
  const gemini = getGeminiModel();

  const contextText = retrievedChunks.length > 0
    ? retrievedChunks.map((chunk, i) =>
        `[Source ${i + 1} - ${chunk.meetingTitle || 'Meeting'}]\n${chunk.text}`
      ).join('\n\n---\n\n')
    : 'No relevant meeting content found.';

  const scope = meetingTitle
    ? `You are analyzing the meeting: "${meetingTitle}".`
    : 'You have access to multiple meeting transcripts.';

  const systemContext = `You are an AI Meeting Memory Assistant. ${scope}
Answer questions based ONLY on the provided meeting context. 
If the answer is not in the context, say "I couldn't find that information in the meeting records."
Be concise, specific, and cite relevant details from the meetings.
Never make up information not present in the context.`;

  const historyText = conversationHistory.length > 0
    ? `\nConversation History:\n${conversationHistory.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n')}\n`
    : '';

  const prompt = `${systemContext}

MEETING CONTEXT:
${contextText}
${historyText}
User Question: ${question}

Answer:`;

  try {
    const startTime = Date.now();
    const result = await gemini.generateContent(prompt);
    const latency = Date.now() - startTime;
    const answer = result.response.text();

    return {
      answer,
      latencyMs: latency,
      model: 'gemini-1.5-flash',
      contextChunksUsed: retrievedChunks.length,
    };
  } catch (error) {
    logger.error('RAG chat failed:', error.message);
    throw new Error(`Chat failed: ${error.message}`);
  }
};

/**
 * Semantic search query: convert question to search-optimized text
 */
const expandSearchQuery = async (query) => {
  const gemini = getGeminiModel();

  try {
    const prompt = `Convert this meeting search query into 3-5 semantic search terms that would help find relevant meeting content. Return only the expanded query as plain text, no formatting.

Query: "${query}"
Expanded:`;

    const result = await gemini.generateContent(prompt);
    return result.response.text().trim();
  } catch {
    return query; // Fall back to original query
  }
};

// Mock analysis for development without API keys
const mockAnalyzeMeeting = async (transcript) => {
  logger.warn('Using mock analysis (GEMINI_API_KEY not set)');
  await new Promise(resolve => setTimeout(resolve, 1500));

  return {
    executiveSummary: 'Team aligned on Q3 priorities: authentication module, Kubernetes deployment, and client demo preparation for next Thursday.',
    detailedSummary: 'The meeting focused on Q3 product roadmap with three main areas: security (authentication module), infrastructure (Kubernetes/CI-CD), and client delivery. Sarah will lead authentication with Mike\'s backend support. Mike will set up GitHub Actions CI/CD pipeline by Friday. The staging environment must be ready by Wednesday for Thursday\'s client demo. A follow-up check-in is scheduled for Wednesday at 10 AM.',
    keyTopics: [
      { title: 'Authentication Module', summary: 'Priority security work, Sarah leading with Mike supporting', duration: '5 min', speakers: ['John', 'Sarah', 'Mike'] },
      { title: 'Kubernetes Deployment', summary: 'Decision to use Kubernetes over Docker Compose', duration: '3 min', speakers: ['Sarah', 'John'] },
      { title: 'Client Demo Preparation', summary: 'Staging env needed by Wednesday for Thursday demo', duration: '4 min', speakers: ['Sarah', 'John'] },
    ],
    decisions: [
      { id: 'd1', decision: 'Use Kubernetes for deployment infrastructure', rationale: 'Better suited for current scale requirements', madeBy: 'John', impact: 'high' },
      { id: 'd2', decision: 'Prioritize authentication module in Q3', rationale: 'Security team flagged concerns', madeBy: 'Team', impact: 'high' },
    ],
    actionItems: [
      { id: 'a1', task: 'Set up JWT authentication infrastructure', assignee: 'Mike', deadline: 'End of this week', priority: 'high', status: 'pending', context: 'Supporting Sarah on auth module' },
      { id: 'a2', task: 'Lead authentication module development', assignee: 'Sarah', deadline: 'Q3 milestone', priority: 'critical', status: 'pending', context: 'Security team concerns flagged' },
      { id: 'a3', task: 'Set up CI/CD pipeline with GitHub Actions', assignee: 'Mike', deadline: 'Friday', priority: 'high', status: 'pending', context: 'Kubernetes deployment pipeline' },
      { id: 'a4', task: 'Prepare staging environment for client demo', assignee: 'Mike', deadline: 'Wednesday', priority: 'critical', status: 'pending', context: 'Client demo on Thursday' },
      { id: 'a5', task: 'Coordinate with design team on UI components', assignee: 'John', deadline: 'Wednesday', priority: 'medium', status: 'pending', context: 'For client demo preparation' },
    ],
    participants: [
      { name: 'John', role: 'Product Manager / Coordinator', speakingTime: '35%' },
      { name: 'Sarah', role: 'Lead Developer', speakingTime: '40%' },
      { name: 'Mike', role: 'Backend/Infrastructure Engineer', speakingTime: '25%' },
    ],
    sentiment: { overall: 'positive', score: 0.72 },
    meetingType: 'planning',
    followUpRequired: true,
    nextMeetingDate: 'Wednesday 10 AM',
  };
};

const analyze = async (transcript, meetingTitle = '') => {
  if (!process.env.GEMINI_API_KEY || process.env.USE_MOCK_AI === 'true') {
    return mockAnalyzeMeeting(transcript);
  }
  return analyzeMeeting(transcript, meetingTitle);
};

const chat = async (question, chunks, history, meetingTitle) => {
  if (!process.env.GEMINI_API_KEY || process.env.USE_MOCK_AI === 'true') {
    return {
      answer: `Based on the meeting context: This is a mock response to "${question}". In production, Gemini AI would analyze the retrieved chunks and provide a grounded answer.`,
      latencyMs: 500,
      model: 'mock',
      contextChunksUsed: chunks.length,
    };
  }
  return ragChat(question, chunks, history, meetingTitle);
};

module.exports = { analyze, chat, generateEmbedding, expandSearchQuery };
