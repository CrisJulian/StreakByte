import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import {
  formatStudyBuddyPrompt,
  STUDY_BUDDY_SYSTEM_INSTRUCTION,
} from '../src/domain/rules/studyContext.ts';

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

interface RequestPayload {
  question?: unknown;
  history?: unknown;
  context?: unknown;
}

const MAX_QUESTION_LEN = 2000;
const MAX_HISTORY_ITEMS = 6;
const MAX_HISTORY_TEXT_LEN = 1000;
const MAX_LESSON_LEN = 64;
const MAX_MISTAKE_LEN = 400;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function getModelCandidates(): string[] {
  const custom = (process.env.GEMINI_MODEL || '').trim();
  const list = [custom, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'].filter(Boolean);
  return Array.from(new Set(list));
}

function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ChatTurn[] = [];
  for (const item of raw.slice(-MAX_HISTORY_ITEMS)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as Record<string, unknown>).role;
    const text = (item as Record<string, unknown>).text;
    if ((role !== 'user' && role !== 'model') || typeof text !== 'string') continue;
    const trimmed = text.trim();
    if (!trimmed) continue;
    cleaned.push({ role, text: trimmed.slice(0, MAX_HISTORY_TEXT_LEN) });
  }
  return cleaned;
}

function sanitizeContext(raw: unknown): {
  currentLesson?: string;
  recentMistake?: string;
  inActiveQuiz?: boolean;
} {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const currentLesson =
    typeof obj.currentLesson === 'string' && obj.currentLesson.trim()
      ? obj.currentLesson.trim().slice(0, MAX_LESSON_LEN)
      : undefined;
  const recentMistake =
    typeof obj.recentMistake === 'string' && obj.recentMistake.trim()
      ? obj.recentMistake.trim().slice(0, MAX_MISTAKE_LEN)
      : undefined;
  const inActiveQuiz = obj.inActiveQuiz === true;
  return {
    ...(currentLesson ? { currentLesson } : {}),
    ...(recentMistake ? { recentMistake } : {}),
    ...(inActiveQuiz ? { inActiveQuiz: true } : {}),
  };
}

export async function POST(request: Request): Promise<Response> {
  const authHeader = request.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = match?.[1]?.trim();
  if (!token) {
    return jsonResponse({ error: 'Authentication required.' }, 401);
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('[api/study-buddy] Missing Supabase server configuration.');
    return jsonResponse({ error: 'Authentication service is not configured.' }, 503);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData?.user) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401);
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    console.error('[api/study-buddy] GEMINI_API_KEY is not configured.');
    return jsonResponse({ error: 'Study Buddy AI is not configured on the server.' }, 503);
  }

  let body: RequestPayload;
  try {
    body = (await request.json()) as RequestPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!body || typeof body.question !== 'string') {
    return jsonResponse({ error: 'Question must be a non-empty string.' }, 400);
  }
  const question = body.question.trim();
  if (!question || question.length > MAX_QUESTION_LEN) {
    return jsonResponse(
      { error: `Question must be between 1 and ${MAX_QUESTION_LEN} characters.` },
      400,
    );
  }

  const history = sanitizeHistory(body.history);
  const context = sanitizeContext(body.context);
  const prompt = formatStudyBuddyPrompt(question, context);

  const contents = [
    ...history.map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: prompt }],
    },
  ];

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta' },
  });

  let lastErr: unknown;
  for (const model of getModelCandidates()) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: STUDY_BUDDY_SYSTEM_INSTRUCTION,
        },
      });
      const reply = response.text?.trim();
      if (reply) {
        return jsonResponse({ reply }, 200);
      }
    } catch (err) {
      lastErr = err;
    }
  }

  console.error('[api/study-buddy] Gemini generation failed:', lastErr);
  return jsonResponse({ error: 'AI service temporarily unavailable.' }, 502);
}
