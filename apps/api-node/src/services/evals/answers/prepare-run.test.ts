import { describe, expect, it } from 'vitest';

import { parseConfig } from '@/config';
import { ANSWER_PROMPT_VERSION } from '@/prompts/answer-prompt';

import { prepareRun, type RunOptions } from './prepare-run';

const createOptions = (overrides: Partial<RunOptions> = {}): RunOptions => {
  const config = parseConfig({
    DATABASE_URL: 'postgres://user@127.0.0.1:5432/handbook',
    GEMINI_API_KEY: 'test-key',
    LLM_PROVIDER: 'gemini'
  });

  return {
    config,
    questionSet: { version: 'questions-v2', section: 'handbook/support', questions: [] },
    backend: 'node',
    database: 'handbook',
    date: '2026-12-28',
    runLabel: '1',
    partLimit: 5,
    ...overrides
  };
};

describe('prepareRun', () => {
  it('uses the prompt of the app when no version is given', () => {
    expect(prepareRun(createOptions()).info.answerPromptVersion).toBe(ANSWER_PROMPT_VERSION);
  });

  it('gives two prompts of the same day their own report and their own saved files', () => {
    const oldRun = prepareRun(createOptions({ promptVersion: 'answer-v1' }));
    const newRun = prepareRun(createOptions());

    expect(oldRun.reportName).not.toBe(newRun.reportName);
    expect(oldRun.answersPath).not.toBe(newRun.answersPath);
    expect(oldRun.verdictsPath).not.toBe(newRun.verdictsPath);
  });

  it('names the model in the report without a colon, which Windows does not allow', () => {
    const { config } = createOptions();
    const run = prepareRun(createOptions({ config: { ...config, LLM_PROVIDER: 'ollama' } }));

    expect(run.reportName).toContain('qwen3.5-4b');
    expect(run.reportName).not.toContain(':');
  });
});
