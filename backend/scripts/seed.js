/**
 * Seed script: creates a demo user and a sample completed meeting
 * so you can explore the app immediately without uploading a real file.
 *
 * Run from the backend/ folder:
 *   node scripts/seed.js
 */
const path = require('path');

require('dotenv').config({
  path: path.join(__dirname, '../.env')
});
const mongoose = require('mongoose');
const User = require('../models/User');
const Meeting = require('../models/Meeting');

const DEMO_TRANSCRIPT = `John: Good morning everyone. Let's kick off the Q3 planning meeting.
Sarah: Thanks John. I have the feature roadmap ready to share.
John: Perfect. Let's start with the authentication module. Mike, you flagged some security concerns?
Mike: Yes, our current session handling is vulnerable. We need to migrate to JWT with refresh tokens.
Sarah: Agreed. I can take the lead on that. I'll need the backend schema updates from Mike.
Mike: I'll have the User model updated by Thursday. Should include refresh token storage and expiry.
John: Good. Let's also discuss the deployment strategy. Are we moving to Kubernetes?
Sarah: I've been evaluating both Kubernetes and Docker Compose. Given our traffic projections, K8s makes more sense.
Mike: I can set up the CI/CD pipeline with GitHub Actions. I'll write the deployment workflows.
John: Timeline?
Mike: Initial pipeline by end of week. Full K8s config by next Wednesday.
Sarah: We need the staging environment up by Tuesday for the client demo on Wednesday afternoon.
John: That's critical. Mike, can you prioritize the staging setup?
Mike: Absolutely. I'll push the staging deployment first, then production.
John: Great. Sarah, can you also coordinate with the design team on the new dashboard UI?
Sarah: Sure. I'll schedule a sync with them for Monday. The mockups should be ready by then.
John: Perfect. Let's schedule a follow-up for Friday morning to check on progress.
Sarah: I'll send the calendar invite.
John: Any blockers?
Mike: We need the AWS credentials for the staging environment.
John: I'll send those to you after this meeting. Anything else?
Sarah: We should also discuss the API rate limiting strategy before the demo.
John: Good point. Let's add that to Friday's agenda. Alright, I think we're set. Thanks everyone.`;

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/ai_meeting_memory');
    console.log('Connected to MongoDB');

    // Clean up any previous demo data
    const existing = await User.findOne({ email: 'demo@example.com' });
    if (existing) {
      await Meeting.deleteMany({ userId: existing._id });
      await User.deleteOne({ _id: existing._id });
    }

    // Create demo user (password gets hashed automatically by the User model)
    const user = await User.create({
      name: 'Alex Demo',
      email: 'demo@example.com',
      password: 'Demo1234!',
      stats: { totalMeetings: 1, totalDuration: 720, totalActionItems: 6 },
    });

    console.log('Created demo user: demo@example.com / Demo1234!');

    // Create a fully "completed" sample meeting with rich AI analysis
    await Meeting.create({
      userId: user._id,
      title: 'Q3 Product Planning',
      description: 'Quarterly planning session covering auth, deployment, and client demo prep',
      date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      duration: 720, // 12 minutes
      status: 'completed',
      processingProgress: 100,
      file: {
        originalName: 'q3-planning.mp3',
        storedName: 'demo-file.mp3',
        path: './uploads/demo-file.mp3',
        mimeType: 'audio/mpeg',
        size: 5_000_000,
        format: 'mp3',
      },
      transcript: {
        fullText: DEMO_TRANSCRIPT,
        segments: [
          { speaker: 'Speaker 1', text: "Good morning everyone. Let's kick off the Q3 planning meeting.", startTime: 0,  endTime: 4,  confidence: 0.98 },
          { speaker: 'Speaker 2', text: 'Thanks John. I have the feature roadmap ready to share.',          startTime: 5,  endTime: 9,  confidence: 0.97 },
          { speaker: 'Speaker 3', text: 'Yes, our current session handling is vulnerable. We need to migrate to JWT with refresh tokens.', startTime: 20, endTime: 26, confidence: 0.96 },
        ],
        language: 'en',
        wordCount: 280,
      },
      analysis: {
        executiveSummary: 'Team aligned on Q3 priorities: JWT authentication migration, Kubernetes deployment, and client demo preparation. Key milestones set for end of week.',
        detailedSummary: "The meeting covered three main workstreams. Authentication: Sarah leads JWT migration with Mike providing backend schema support by Thursday. Infrastructure: Team decided on Kubernetes over Docker Compose; Mike sets up GitHub Actions CI/CD by Friday and staging environment by Tuesday. Client Demo: Staging environment ready Tuesday for Wednesday demo; Sarah coordinates UI with design team Monday.",
        keyTopics: [
          { title: 'JWT Authentication Migration', summary: 'Migrating from session-based to JWT with refresh tokens for better security', duration: '5 min', speakers: ['John', 'Sarah', 'Mike'] },
          { title: 'Kubernetes Deployment',         summary: 'Decision to use K8s based on traffic projections. CI/CD with GitHub Actions',  duration: '6 min', speakers: ['John', 'Sarah', 'Mike'] },
          { title: 'Client Demo Preparation',       summary: 'Staging environment by Tuesday, client demo Wednesday afternoon',            duration: '4 min', speakers: ['John', 'Sarah'] },
        ],
        decisions: [
          { id: 'd1', decision: 'Migrate authentication to JWT with refresh tokens', rationale: 'Current session handling has security vulnerabilities', madeBy: 'Team', impact: 'high' },
          { id: 'd2', decision: 'Use Kubernetes for production deployment',          rationale: 'Better suited for traffic projections vs Docker Compose', madeBy: 'John', impact: 'high' },
          { id: 'd3', decision: 'Use GitHub Actions for CI/CD pipeline',             rationale: 'Already using GitHub, seamless integration', madeBy: 'Mike', impact: 'medium' },
        ],
        actionItems: [
          { id: 'a1', task: 'Update User model with refresh token storage and expiry', assignee: 'Mike',  deadline: 'Thursday',     priority: 'high',     status: 'pending',     context: 'JWT migration requirement' },
          { id: 'a2', task: 'Lead JWT authentication module implementation',           assignee: 'Sarah', deadline: 'Q3 milestone', priority: 'critical', status: 'in_progress', context: 'Security vulnerability fix' },
          { id: 'a3', task: 'Set up staging environment on AWS',                       assignee: 'Mike',  deadline: 'Tuesday',      priority: 'critical', status: 'pending',     context: 'Required for Wednesday client demo' },
          { id: 'a4', task: 'Set up GitHub Actions CI/CD workflows',                   assignee: 'Mike',  deadline: 'End of week',  priority: 'high',     status: 'pending',     context: 'K8s deployment pipeline' },
          { id: 'a5', task: 'Coordinate with design team on dashboard UI mockups',     assignee: 'Sarah', deadline: 'Monday',       priority: 'medium',   status: 'pending',     context: 'For client demo' },
          { id: 'a6', task: 'Send AWS credentials to Mike',                           assignee: 'John',  deadline: 'Today',        priority: 'high',     status: 'completed',   context: 'Blocker for staging deployment' },
        ],
        participants: [
          { name: 'John',  role: 'Product Manager',          speakingTime: '35%' },
          { name: 'Sarah', role: 'Lead Developer',           speakingTime: '40%' },
          { name: 'Mike',  role: 'Infrastructure Engineer',  speakingTime: '25%' },
        ],
        sentiment: { overall: 'positive', score: 0.71 },
        meetingType: 'planning',
        followUpRequired: true,
        nextMeetingDate: 'Friday morning',
      },
      embeddings: { stored: false, chromaIds: [] },
      tags: ['q3', 'planning', 'authentication', 'deployment'],
      transcribedAt: new Date(),
      analyzedAt: new Date(),
      completedAt: new Date(),
    });

    console.log('Created demo meeting: "Q3 Product Planning"');
    console.log('\n✅ Seed complete!');
    console.log('Login with:');
    console.log('  Email:    demo@example.com');
    console.log('  Password: Demo1234!');
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
  } finally {
    await mongoose.disconnect();
  }
}

seed();
