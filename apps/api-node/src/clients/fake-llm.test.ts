import { describe, expect, it } from 'vitest';

import { collectValues } from '@/utils/collect-values';

import { createFakeLlm } from './fake-llm';

const PROMPT = { systemPrompt: '', userPrompt: '<source>expense</source>\n\n<question>\nWho is on call?\n</question>' };

describe('createFakeLlm', () => {
  it('answers the question in several pieces, whatever the sources say, then finishes', async () => {
    const events = await collectValues(createFakeLlm({ piecePauseMs: 0 }).streamAnswer(PROMPT));
    const text = events.map((event) => (event.type === 'text' ? event.text : '')).join('');

    expect(events).toHaveLength(6);
    expect(text).toBe('The support manager of the week is on call.');
    expect(events.at(-1)?.type).toBe('finish');
  });

  it('stops waiting when the client leaves', async () => {
    const controller = new AbortController();
    const events = createFakeLlm({ piecePauseMs: 60_000 }).streamAnswer({ ...PROMPT, signal: controller.signal });
    const firstEvent = events.next();

    controller.abort();

    await expect(firstEvent).rejects.toThrow(/aborted/);
  });
});
