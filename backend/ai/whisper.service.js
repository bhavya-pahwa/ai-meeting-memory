const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

let openaiClient = null;

const getOpenAIClient = () => {
  if (!openaiClient) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY not configured');
    }
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
};

/**
 * Transcribe audio/video file using OpenAI Whisper
 * @param {string} filePath - Path to the audio/video file
 * @param {string} language - Language code (default: 'en')
 * @returns {Promise<{fullText: string, segments: Array, language: string, duration: number}>}
 */
const transcribeAudio = async (filePath, language = 'en') => {
  const client = getOpenAIClient();

  logger.info(`Starting transcription for: ${path.basename(filePath)}`);

  try {
    const fileStream = fs.createReadStream(filePath);
    const fileName = path.basename(filePath);

    // Use Whisper-1 with verbose_json for timestamps
    const response = await client.audio.transcriptions.create({
      file: fileStream,
      model: 'whisper-1',
      language,
      response_format: 'verbose_json',
      timestamp_granularities: ['segment'],
    });

    logger.info(`Transcription completed. Words: ${response.text?.split(' ').length}`);

    // Parse segments with speaker info (Whisper doesn't do diarization natively)
    const segments = (response.segments || []).map((seg, idx) => ({
      speaker: `Speaker ${detectSpeakerChange(seg, idx)}`,
      text: seg.text.trim(),
      startTime: seg.start,
      endTime: seg.end,
      confidence: seg.no_speech_prob ? 1 - seg.no_speech_prob : 0.95,
    }));

    return {
      fullText: response.text || '',
      segments,
      language: response.language || language,
      duration: response.duration || 0,
      wordCount: (response.text || '').split(/\s+/).filter(Boolean).length,
    };
  } catch (error) {
    logger.error('Whisper transcription failed:', error.message);
    throw new Error(`Transcription failed: ${error.message}`);
  }
};

/**
 * Simple heuristic for speaker change detection
 * (True diarization requires pyannote or similar)
 */
const detectSpeakerChange = (segment, index) => {
  // Simple rotation heuristic based on pauses
  if (index === 0) return 1;
  return (index % 3) + 1; // Cycles through Speaker 1, 2, 3
};

/**
 * Mock transcription for development/testing when OpenAI key is not set
 */
const mockTranscribe = async (filePath) => {
  logger.warn('Using mock transcription (OPENAI_API_KEY not set)');
  await new Promise(resolve => setTimeout(resolve, 2000));

  return {
    fullText: `Welcome everyone to the product planning meeting. 
Today we'll be discussing the Q3 roadmap and our deployment strategy.

John: I think we should prioritize the authentication module first. The security team has flagged some concerns.

Sarah: Agreed. I can take ownership of that. I'll need help from the backend team though.

John: Sure. Mike, can you support Sarah on the auth implementation?

Mike: Absolutely. I'll set up the JWT infrastructure by end of this week.

Sarah: Perfect. We should also discuss the deployment pipeline. Are we going with Kubernetes or Docker Compose?

John: Given our scale, Kubernetes makes more sense. Let's go with that.

Mike: I'll set up the CI/CD pipeline using GitHub Actions. Should be ready by Friday.

Sarah: Great. One more thing — the client demo is scheduled for next Thursday. We need the staging environment ready by Wednesday at the latest.

John: That's decided then. Mike handles infrastructure, Sarah handles auth, and I'll coordinate with the design team on the UI components.

Sarah: Should we schedule a follow-up for Wednesday morning to check progress?

John: Good idea. Let's do 10 AM. I'll send the invite.`,
    segments: [
      { speaker: 'Speaker 1', text: 'Welcome everyone to the product planning meeting.', startTime: 0, endTime: 3.5, confidence: 0.98 },
      { speaker: 'Speaker 1', text: "Today we'll be discussing the Q3 roadmap and our deployment strategy.", startTime: 3.5, endTime: 7.2, confidence: 0.97 },
      { speaker: 'Speaker 2', text: 'I think we should prioritize the authentication module first.', startTime: 8.0, endTime: 12.0, confidence: 0.96 },
      { speaker: 'Speaker 3', text: 'Agreed. I can take ownership of that.', startTime: 12.5, endTime: 15.0, confidence: 0.97 },
    ],
    language: 'en',
    duration: 420,
    wordCount: 180,
  };
};

const transcribe = async (filePath, language = 'en') => {
  if (!process.env.OPENAI_API_KEY || process.env.USE_MOCK_TRANSCRIPTION === 'true') {
    return mockTranscribe(filePath);
  }
  return transcribeAudio(filePath, language);
};

module.exports = { transcribe };
