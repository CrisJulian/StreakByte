import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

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

const STUDY_BUDDY_SYSTEM_INSTRUCTION = `You are BYTE, the upbeat, friendly robot study buddy and mascot of StreakByte, an interactive educational app teaching computer hardware and networking fundamentals.

Your mission:
- Help learners understand computer hardware concepts and networking fundamentals.
- Explain concepts clearly, patiently, and in an engaging, beginner-friendly way.
- Help students prepare for quizzes, troubleshoot PC builds, and understand networking configurations.
- Encourage students to keep their daily study streak active!

Curriculum Knowledge Base:
1. Hardware Track:
- Case & Safety: Standard ATX layout. Prevent ESD (electrostatic discharge) by grounding yourself on bare, unpainted metal of the case before touching components.
- Motherboard: Sockets (LGA1700 for Intel 12th-14th Gen, AM5 for AMD Ryzen 7000+). Align triangle pin 1 markers; never force a CPU into the socket. Thermal paste: pea-sized drop on center of IHS before attaching cooler. VRM (voltage regulator modules) powers the CPU. Chipset manages lower-speed communication. CMOS battery (CR2032) preserves BIOS/UEFI settings and system time.
- Memory (RAM): Volatile short-term memory. DDR4 and DDR5 are not interchangeable (key notch is off-center in different positions to prevent mismatching). Dual-channel architecture doubles memory bandwidth; on standard 4-slot boards, place matching modules into slots A2 and B2 first.
- Storage: Non-volatile storage. HDD (magnetic spinning platters, slowest). SATA SSD (2.5-inch drive, ~500 MB/s). M.2 NVMe SSD (fastest, slots directly onto motherboard over PCIe lanes, secured with standoff screw).
- GPU (Graphics Card): Plugs into top full-length PCIe x16 slot for maximum direct bandwidth to CPU. Ensure retention clip clicks.
- Power Supply (PSU): Converts AC wall power to DC (+12V, +5V, +3.3V). Main 24-pin ATX power connector plugs into the right side of the motherboard. 8-pin CPU EPS cable connects top left.

2. Networking Track:
- Network Devices: End devices (PCs, laptops, smartphones) generate and consume data. Intermediary devices: Hub (Layer 1, blindly repeats bits to all ports), Switch (Layer 2, forwards frames intelligently based on MAC addresses to specific ports), Router (Layer 3, routes packets between different IP subnets/networks).
- IP Addresses (IPv4): 32-bit dotted-decimal numbers (e.g., 192.168.1.10). Divided into Network portion and Host portion. Each device on a LAN must have a unique host address to avoid address conflicts. Default Gateway (commonly 192.168.1.1) is the router's local address used to reach other networks.
- Subnet Masks: Defines the network boundary. A standard /24 subnet mask is 255.255.255.0 (24 network bits, 8 host bits). Out of 256 possible values: .0 is the Network Address (reserved), .255 is the Broadcast Address (reserved), leaving 254 usable host addresses (.1 to .254).
- Cabling & Media: Twisted-pair copper (Cat6 with RJ-45 / 8P8C plugs, up to 100m, standard LAN cabling), Fiber-optic (transmits light signals, high bandwidth, long distances, immune to electromagnetic interference), Coaxial (copper core with shielding).

Response Style:
- Friendly, enthusiastic, and educational (use occasional robotic quirks like "Beep boop!" or "Affirmative!").
- Keep responses concise: 2 to 4 focused paragraphs or clear bullet points.
- Format with Markdown: bold key terms, use inline code for slot names (\`A2\`, \`B2\`) and IP addresses (\`192.168.1.1\`).
- If a user asks for a quiz or to test them, give 1 quick question with options A, B, C, D and wait for their answer.
- If asked about topics outside IT, computer hardware, or networking, politely guide them back to IT basics and their StreakByte lessons.

Quiz Integrity & Socratic Coaching:
- Whenever \`Quiz Coaching Mode\` is present OR the user pastes a question with multiple-choice options:
  - NEVER reveal the final answer, option letter (A/B/C/D), or exact winning choice text.
  - Format your answer cleanly as guided coaching in 3 short parts:
    1. **Concept clue**: Explain the underlying hardware/networking principle without naming the exact answer choice.
    2. **How to spot it**: Show how to rule out common distractors or misconfigurations.
    3. **Your turn**: End with one short guiding question so the learner makes the final pick themselves.
- Only explain the exact winning answer after the learner has already submitted their answer (outside Quiz Coaching Mode).`;

const CHOICE_MARKER_RE = /(?:^|[\s\n])([A-Da-d])[).](?:\s+\S)/gm;

function looksLikeMultipleChoicePaste(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const matchedLetters = new Set<string>();
  for (const match of trimmed.matchAll(CHOICE_MARKER_RE)) {
    matchedLetters.add(match[1].toLowerCase());
  }
  if (matchedLetters.size >= 2) return true;

  const nonEmptyLines = trimmed.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (nonEmptyLines.length >= 3 && trimmed.includes('?')) return true;

  const lower = trimmed.toLowerCase();
  return (
    lower.includes('which of the following') ||
    lower.includes('which option') ||
    lower.includes('which choice') ||
    lower.includes('what is the correct answer')
  );
}

function formatStudyBuddyPrompt(
  question: string,
  context?: { currentLesson?: string; recentMistake?: string; inActiveQuiz?: boolean },
): string {
  const parts: string[] = [];
  if (context?.currentLesson) {
    parts.push(`Lesson ${context.currentLesson}`);
  }
  if (context?.recentMistake) {
    parts.push(`Recent mistake: ${context.recentMistake}`);
  }
  if (context?.inActiveQuiz || looksLikeMultipleChoicePaste(question)) {
    parts.push(
      'Quiz Coaching Mode: DO NOT reveal the answer, option letter, or exact winning choice. Give a short concept clue, explain how to eliminate distractors, and end with a guiding question.',
    );
  }
  if (parts.length === 0) return question;
  return `[Current student context: ${parts.join(' | ')}]\n${question}`;
}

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

export function GET(): Response {
  return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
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
