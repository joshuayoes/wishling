import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { templateObituary, templateObituaryText, type ObituaryFacts } from '@/domain/obituary';

const mockGenerateAsync = jest.fn<(input: string, options?: Record<string, unknown>) => Promise<{ value: string }>>();

jest.mock('expo-ai', () => ({
  generateAsync: (input: string, options?: Record<string, unknown>) => mockGenerateAsync(input, options),
}));

// eslint-disable-next-line import/first
import { writeObituary, writeObituaryOnce } from '../eulogy';

const facts: ObituaryFacts = {
  name: 'Pip',
  speciesTitle: 'Trail Sprout',
  wishText: 'walk 10,000 steps a day',
  bornAt: 0,
  diedAt: 10 * 86_400_000,
  daysLived: 10,
  daysKept: 4,
  daysBroken: 6,
  bestStreakDays: 3,
  causeOfDeath: 'a sedentary week',
};
const templateText = templateObituaryText(templateObituary(facts));
const aiText =
  'Pip, a Trail Sprout of modest ambition, has died. Pip walked bravely for four days. Pip is survived by a tire swing.';

describe('writeObituary', () => {
  beforeEach(() => {
    mockGenerateAsync.mockReset();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns on-device text with instructions and a deadline', async () => {
    mockGenerateAsync.mockResolvedValue({ value: `  ${aiText}  ` });
    await expect(writeObituary(facts)).resolves.toEqual({ text: aiText, source: 'ai' });
    const [prompt, options] = mockGenerateAsync.mock.calls[0];
    expect(prompt).toContain('Pip');
    expect(options).toMatchObject({ timeoutMs: 8_000 });
    expect(String(options?.instructions)).toContain('Backyard Gazette');
  });

  it('falls back to the template when the model is unavailable', async () => {
    mockGenerateAsync.mockRejectedValue(new Error('ERR_MODEL_UNAVAILABLE'));
    await expect(writeObituary(facts)).resolves.toEqual({ text: templateText, source: 'template' });
  });

  it('falls back when the model returns almost nothing', async () => {
    mockGenerateAsync.mockResolvedValue({ value: 'RIP.' });
    await expect(writeObituary(facts)).resolves.toMatchObject({ source: 'template' });
  });

  it('falls back at the deadline and aborts the request', async () => {
    jest.useFakeTimers();
    let receivedSignal: AbortSignal | undefined;
    mockGenerateAsync.mockImplementation((_input, options) => {
      receivedSignal = options?.signal as AbortSignal;
      return new Promise(() => {});
    });
    const pending = writeObituary(facts, { deadlineMs: 8_000 });
    await jest.advanceTimersByTimeAsync(8_000);
    await expect(pending).resolves.toEqual({ text: templateText, source: 'template' });
    expect(receivedSignal?.aborted).toBe(true);
  });

  it('strips markdown and trims very long output', async () => {
    mockGenerateAsync.mockResolvedValue({ value: `# Headline\n**${aiText}** ${'More. '.repeat(200)}` });
    const result = await writeObituary(facts);
    expect(result.source).toBe('ai');
    expect(result.text.startsWith('Pip, a Trail Sprout')).toBe(true);
    expect(result.text.length).toBeLessThanOrEqual(701);
  });
});

describe('writeObituaryOnce', () => {
  it('shares one generation per pet', async () => {
    mockGenerateAsync.mockReset();
    mockGenerateAsync.mockResolvedValue({ value: aiText });
    const [first, second] = await Promise.all([writeObituaryOnce('pip-1', facts), writeObituaryOnce('pip-1', facts)]);
    expect(first).toEqual(second);
    expect(mockGenerateAsync).toHaveBeenCalledTimes(1);
  });
});
