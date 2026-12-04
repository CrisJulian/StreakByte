import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchProxyReply,
  geminiStudyBuddy,
  STUDY_BUDDY_SYSTEM_INSTRUCTION,
} from '../geminiStudyBuddy';
import { STUDY_BUDDY_GREETING } from '../../../data/studyBuddy';
import { POST as studyBuddyPost } from '../../../../api/study-buddy';

const mockSupabaseClient = vi.hoisted(() => ({
  auth: {
    getSession: vi.fn(),
    getUser: vi.fn(),
  },
}));

vi.mock('../../supabase/supabaseClient', () => ({
  supabase: mockSupabaseClient,
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => mockSupabaseClient),
}));

const { capturedPrompts } = vi.hoisted(() => ({
  capturedPrompts: [] as Array<{ contents: unknown[]; config?: { systemInstruction?: string } }>,
}));

vi.mock('@google/genai', () => {
  return {
    GoogleGenAI: class MockGoogleGenAI {
      apiKey: string;
      models = {
        generateContent: vi.fn(async (params: { contents: unknown[]; config?: { systemInstruction?: string } }) => {
          capturedPrompts.push(params);
          if (this.apiKey === 'invalid-key') {
            throw new Error('API key invalid');
          }
          return {
            text: 'BYTE AI: Dual-channel memory doubles bandwidth between CPU and RAM modules.',
          };
        }),
      };
      constructor(options: { apiKey: string }) {
        this.apiKey = options.apiKey;
      }
    },
  };
});

describe('geminiStudyBuddy adapter', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('exposes the standard Study Buddy greeting', () => {
    expect(geminiStudyBuddy.greeting).toBe(STUDY_BUDDY_GREETING);
  });

  it('contains comprehensive curriculum guidance and Socratic quiz coaching rules in system instructions', () => {
    expect(STUDY_BUDDY_SYSTEM_INSTRUCTION).toContain('Hardware Track');
    expect(STUDY_BUDDY_SYSTEM_INSTRUCTION).toContain('Networking Track');
    expect(STUDY_BUDDY_SYSTEM_INSTRUCTION).toContain('slots A2 and B2');
    expect(STUDY_BUDDY_SYSTEM_INSTRUCTION).toContain('255.255.255.0');
    expect(STUDY_BUDDY_SYSTEM_INSTRUCTION).toContain('Quiz Integrity & Socratic Coaching');
    expect(STUDY_BUDDY_SYSTEM_INSTRUCTION).toContain('NEVER reveal the final answer');
  });

  it('synchronously falls back to local study buddy when no API key is provided', () => {
    const result = geminiStudyBuddy.reply('Explain the RAM key notch');
    expect(typeof result).toBe('string');
    expect((result as string).toLowerCase()).toContain('notch');
  });

  it('calls Gemini and returns AI response when an API key is provided', async () => {
    const result = await geminiStudyBuddy.reply('What is dual-channel?', {
      apiKey: 'valid-test-key',
      history: [
        { role: 'user', text: 'Hi' },
        { role: 'model', text: 'Hello!' },
      ],
      currentLesson: 'hw-3',
    });

    expect(typeof result).toBe('string');
    expect(result).toContain('BYTE AI: Dual-channel memory');
  });

  it('gracefully falls back to local responder when Gemini API throws an error', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await geminiStudyBuddy.reply('Explain the RAM key notch', {
      apiKey: 'invalid-key',
    });

    expect(typeof result).toBe('string');
    expect((result as string).toLowerCase()).toContain('notch');
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('guides learners without revealing the direct answer during an active quiz or pasted choices', async () => {
    // Offline/pasted MCQ coaching
    const offlineCoaching = geminiStudyBuddy.reply(
      'Which slots activate dual-channel first?\nA) A1 and A2\nB) A2 and B2\nC) B1 and B2\nD) Only A1',
    );
    expect(typeof offlineCoaching).toBe('string');
    expect(offlineCoaching as string).toContain('Quiz Coaching (No Spoilers)');
    expect(offlineCoaching as string).not.toContain('A2 and B2');

    // Online Gemini request receives Quiz Coaching Mode directive
    await geminiStudyBuddy.reply('Which slot goes first?', {
      apiKey: 'valid-test-key',
      currentLesson: 'hw-3',
      inActiveQuiz: true,
    });
    const lastCall = capturedPrompts[capturedPrompts.length - 1];
    const lastContent = JSON.stringify(lastCall?.contents ?? []);
    expect(lastContent).toContain('Quiz Coaching Mode');
  });

  it('calls /api/study-buddy proxy with Supabase Bearer token', async () => {
    mockSupabaseClient.auth.getSession.mockResolvedValue({
      data: { session: { access_token: 'jwt-123' } },
    });
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ reply: 'BYTE Proxy: RAM notch prevents wrong generation!' }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    const reply = await fetchProxyReply('Explain the RAM key notch', { currentLesson: 'hw-3' });
    expect(reply).toBe('BYTE Proxy: RAM notch prevents wrong generation!');
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/study-buddy',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-123' }),
      }),
    );
  });

  it('enforces auth, validates inputs, and calls Gemini on /api/study-buddy POST', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key');
    vi.stubEnv('GEMINI_API_KEY', 'valid-server-key');

    // Missing Bearer token -> 401
    const unauthRes = await studyBuddyPost(
      new Request('https://streakbyte.app/api/study-buddy', {
        method: 'POST',
        body: JSON.stringify({ question: 'What is RAM?' }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    // Authenticated user + blank question -> 400
    mockSupabaseClient.auth.getUser.mockResolvedValue({
      data: { user: { id: 'u-1' } },
      error: null,
    });
    const badBodyRes = await studyBuddyPost(
      new Request('https://streakbyte.app/api/study-buddy', {
        method: 'POST',
        headers: { Authorization: 'Bearer jwt-123' },
        body: JSON.stringify({ question: '   ' }),
      }),
    );
    expect(badBodyRes.status).toBe(400);

    // Valid authenticated request -> 200 with no-store cache header
    const okRes = await studyBuddyPost(
      new Request('https://streakbyte.app/api/study-buddy', {
        method: 'POST',
        headers: { Authorization: 'Bearer jwt-123' },
        body: JSON.stringify({
          question: 'What is dual channel?',
          context: { currentLesson: 'hw-3', inActiveQuiz: true },
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('Cache-Control')).toBe('no-store');
    await expect(okRes.json()).resolves.toEqual({
      reply: 'BYTE AI: Dual-channel memory doubles bandwidth between CPU and RAM modules.',
    });
  });
});
