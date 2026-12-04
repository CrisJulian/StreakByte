import { GoogleGenAI } from '@google/genai';
import type { StudyBuddyContext, StudyBuddyService } from '../../application/ports';
import {
  formatStudyBuddyPrompt,
  STUDY_BUDDY_SYSTEM_INSTRUCTION,
} from '../../domain/rules/studyContext';
import { STUDY_BUDDY_GREETING } from '../../data/studyBuddy';
import { localStudyBuddy } from '../local/localStudyBuddy';
import { supabase } from '../supabase/supabaseClient';

export { STUDY_BUDDY_SYSTEM_INSTRUCTION };

function getDevOnlyApiKey(contextApiKey?: string): string {
  if (contextApiKey && contextApiKey.trim()) return contextApiKey.trim();
  // Never bundle VITE_GEMINI_API_KEY in production builds — only allow in local Vite dev.
  if (typeof import.meta !== 'undefined' && import.meta.env?.DEV && import.meta.env?.VITE_GEMINI_API_KEY) {
    return String(import.meta.env.VITE_GEMINI_API_KEY).trim();
  }
  return '';
}

function getModelCandidates(): string[] {
  const custom =
    typeof import.meta !== 'undefined' && import.meta.env?.DEV && import.meta.env?.VITE_GEMINI_MODEL
      ? String(import.meta.env.VITE_GEMINI_MODEL).trim()
      : '';
  const list = [custom, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'].filter(Boolean);
  return Array.from(new Set(list));
}

async function fetchGeminiReply(
  apiKey: string,
  question: string,
  context?: StudyBuddyContext,
): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { apiVersion: 'v1beta' },
  });

  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  if (context?.history && context.history.length > 0) {
    const recent = context.history.slice(-6);
    for (const msg of recent) {
      contents.push({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }],
      });
    }
  }

  const prompt = formatStudyBuddyPrompt(question, context);

  contents.push({
    role: 'user',
    parts: [{ text: prompt }],
  });

  const models = getModelCandidates();
  let lastErr: unknown;

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: STUDY_BUDDY_SYSTEM_INSTRUCTION,
        },
      });

      const text = response.text?.trim();
      if (text) {
        return text;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  console.warn('[StudyBuddy] All Gemini models failed or unavailable. Falling back to local responder.', lastErr);
  return localStudyBuddy.reply(question, context);
}

/** Calls the authenticated server-side `/api/study-buddy` proxy so Gemini API keys never ship to the browser. */
export async function fetchProxyReply(
  question: string,
  context?: StudyBuddyContext,
): Promise<string> {
  const sessionResult = supabase ? await supabase.auth.getSession() : null;
  const token = sessionResult?.data?.session?.access_token;
  if (!token) {
    throw new Error('No authenticated Supabase session for Study Buddy proxy.');
  }

  const res = await fetch('/api/study-buddy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      question,
      history: context?.history?.slice(-6),
      context: {
        currentLesson: context?.currentLesson,
        recentMistake: context?.recentMistake,
        inActiveQuiz: context?.inActiveQuiz,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Study Buddy proxy failed (${res.status}).`);
  }

  const data = (await res.json()) as { reply?: unknown };
  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('Study Buddy proxy returned empty reply.');
  }
  return data.reply.trim();
}

export const geminiStudyBuddy: StudyBuddyService = {
  greeting: STUDY_BUDDY_GREETING,

  reply(question: string, context?: StudyBuddyContext): string | Promise<string> {
    const isOnline = typeof navigator === 'undefined' || navigator.onLine;
    if (!isOnline) {
      return localStudyBuddy.reply(question, context);
    }

    const explicitKey = context?.apiKey?.trim();
    if (explicitKey) {
      return fetchGeminiReply(explicitKey, question, context).catch((err) => {
        console.warn('[StudyBuddy] Fallback to local responder:', err);
        return localStudyBuddy.reply(question, context);
      });
    }

    // Keep unit tests deterministic/synchronous unless explicit apiKey or proxy helper is called.
    if (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test') {
      return localStudyBuddy.reply(question, context);
    }

    return fetchProxyReply(question, context).catch((proxyErr) => {
      const devKey = getDevOnlyApiKey();
      if (devKey) {
        return fetchGeminiReply(devKey, question, context).catch((devErr) => {
          console.warn('[StudyBuddy] Fallback to local responder:', devErr);
          return localStudyBuddy.reply(question, context);
        });
      }
      console.warn('[StudyBuddy] Fallback to local responder:', proxyErr);
      return localStudyBuddy.reply(question, context);
    });
  },
};
