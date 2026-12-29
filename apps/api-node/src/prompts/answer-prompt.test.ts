import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { ANSWER_PROMPT_V2, ANSWER_PROMPT_VERSION } from './answer-prompt';

describe('the prompt of an answer', () => {
  it('is the same in api-laravel, so the comparison of the backends is fair', () => {
    // The name of the file holds the version: a new version here fails until Laravel gets it too.
    const filePath = `../../../api-laravel/resources/prompts/${ANSWER_PROMPT_VERSION}.txt`;
    const fileUrl = new URL(filePath, import.meta.url);
    const laravelPrompt = readFileSync(fileUrl, 'utf8');

    expect(laravelPrompt.trimEnd()).toBe(ANSWER_PROMPT_V2);
  });
});
