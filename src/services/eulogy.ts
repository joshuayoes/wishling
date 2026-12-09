import {
  OBITUARY_INSTRUCTIONS,
  obituaryPrompt,
  templateObituary,
  templateObituaryText,
  type ObituaryFacts,
} from '@/domain/obituary';

/** The design's hard limit: the funeral never waits longer than this for the on-device model. */
export const EULOGY_DEADLINE_MS = 8_000;

const MAX_OBITUARY_CHARACTERS = 700;

export type ObituaryText = {
  text: string;
  /** 'ai' = written on-device by Apple Foundation Models via expo-ai; 'template' = the funny fallback. */
  source: 'ai' | 'template';
};

type WriteOptions = {
  deadlineMs?: number;
  signal?: AbortSignal;
};

/** Model output we're willing to print: non-empty, no markdown headline, not absurdly long. */
function cleanModelText(raw: string): string | null {
  const text = raw
    .replace(/^#+\s.*$/gm, '')
    .replace(/\*\*/g, '')
    .trim()
    .replace(/^"(.*)"$/s, '$1')
    .trim();
  if (text.length < 40) return null;
  return text.length > MAX_OBITUARY_CHARACTERS ? `${text.slice(0, MAX_OBITUARY_CHARACTERS).replace(/\s+\S*$/, '')}…` : text;
}

/**
 * Writes the obituary body on-device when possible, otherwise returns the template.
 * Never rejects and never takes longer than `deadlineMs` (default 8 s): unavailable models
 * (Simulator, iOS < 26, Apple Intelligence off), errors, empty output and timeouts all fall back.
 */
export async function writeObituary(facts: ObituaryFacts, options: WriteOptions = {}): Promise<ObituaryText> {
  const deadlineMs = options.deadlineMs ?? EULOGY_DEADLINE_MS;
  const fallback: ObituaryText = { text: templateObituaryText(templateObituary(facts)), source: 'template' };
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  options.signal?.addEventListener('abort', abortFromCaller);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, deadlineMs);
  });

  const generation = (async (): Promise<string | null> => {
    try {
      // Imported lazily so a missing native module (old dev client, web, tests) is just "unavailable".
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { generateAsync } = require('expo-ai') as typeof import('expo-ai');
      const result = await generateAsync(obituaryPrompt(facts), {
        instructions: OBITUARY_INSTRUCTIONS,
        timeoutMs: deadlineMs,
        signal: controller.signal,
      });
      return cleanModelText(result.value);
    } catch {
      return null;
    }
  })();

  try {
    const text = await Promise.race([generation, deadline]);
    return text ? { text, source: 'ai' } : fallback;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

const inFlight = new Map<string, Promise<ObituaryText>>();

/**
 * One generation per pet, shared by the pre-warm (at "dying") and the funeral screen, so the
 * obituary is usually ready before the curtain rises and is never written twice at once.
 */
export function writeObituaryOnce(wishlingId: string, facts: ObituaryFacts): Promise<ObituaryText> {
  const existing = inFlight.get(wishlingId);
  if (existing) return existing;
  const pending = writeObituary(facts).finally(() => inFlight.delete(wishlingId));
  inFlight.set(wishlingId, pending);
  return pending;
}
