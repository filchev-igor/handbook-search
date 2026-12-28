import { describe, expect, it } from 'vitest';

import { UpstreamError } from '@/clients/upstream-error';
import type { LlmClient, LlmPrompt } from '@/types/llm';
import type { Search, SearchRequest, SearchResult } from '@/types/search';
import { collectValues } from '@/utils/collect-values';

import { createAsk } from './ask';

const THRESHOLD = 0.65;
// 2,500 tokens at 0.3 USD and 400 at 2.5 USD a million.
const EXPECTED_COST_USD = 1_750 / 1_000_000;
const SEARCH_USAGE = { embeddingModel: 'model-a', inputTokens: 5, embeddingMs: 1, databaseMs: 1 };

type LlmScript = {
  texts: string[];
  isCutOff?: boolean;
  /** Thrown after the texts, in place of the end. */
  error?: Error;
};

type AskOptions = {
  scores?: number[];
  script?: LlmScript;
};

const createPart = (score: number): SearchResult => {
  return { title: 'Page', url: 'https://example.com/a', headingPath: 'Page > Part', content: String(score), score };
};

const createSearch = (results: SearchResult[]) => {
  const requests: SearchRequest[] = [];

  const search: Search = (request) => {
    requests.push(request);

    return Promise.resolve({ results, usage: SEARCH_USAGE });
  };

  return { search, requests };
};

const createLlm = ({ texts, isCutOff = false, error }: LlmScript) => {
  const prompts: LlmPrompt[] = [];

  const streamAnswer: LlmClient['streamAnswer'] = async function* (prompt) {
    prompts.push(prompt);

    for (const text of texts) {
      yield await Promise.resolve({ type: 'text', text });
    }

    if (error) {
      throw error;
    }

    yield { type: 'finish', isCutOff, usage: { inputTokens: 2_500, outputTokens: 400 } };
  };

  const price = { usdPerMillionInputTokens: 0.3, usdPerMillionOutputTokens: 2.5 };
  const llm: LlmClient = { provider: 'fake', model: 'fake-model', price, streamAnswer };

  return { llm, prompts };
};

const prepareAsk = ({ scores = [0.8], script = { texts: ['Yes.'] } }: AskOptions = {}) => {
  const { search, requests } = createSearch(scores.map((score) => createPart(score)));
  const { llm, prompts } = createLlm(script);

  return { ask: createAsk({ search, llm, partLimit: 7, relevanceThreshold: THRESHOLD }), requests, prompts };
};

const readEvents = async (options: AskOptions) => {
  const { ask } = prepareAsk(options);
  const events = await ask({ question: 'Who?', signal: new AbortController().signal });

  return collectValues(events);
};

const readTexts = async (texts: string[]) => {
  const events = await readEvents({ script: { texts } });

  return events.flatMap((event) => (event.type === 'token' ? [event.text] : []));
};

describe('createAsk', () => {
  it('streams the text and ends with the sources and the cost', async () => {
    const events = await readEvents({ script: { texts: ['Call ', 'the manager.'] } });

    expect(events).toMatchObject([
      { type: 'token', text: 'Call ' },
      { type: 'token', text: 'the manager.' },
      {
        type: 'done',
        isCovered: true,
        isCutOff: false,
        sources: [{ title: 'Page', url: 'https://example.com/a' }],
        usage: { topScore: 0.8, answer: { provider: 'fake', promptVersion: 'answer-v3', costUsd: EXPECTED_COST_USD } }
      }
    ]);
  });

  it('searches for as many parts as the config allows', async () => {
    const { ask, requests } = prepareAsk();

    await ask({ question: 'Who?', signal: new AbortController().signal });

    expect(requests).toMatchObject([{ query: 'Who?', limit: 7 }]);
  });

  it('shows the model only the parts at or above the threshold', async () => {
    const { ask, prompts } = prepareAsk({ scores: [0.8, 0.65, 0.649] });

    await collectValues(await ask({ question: 'Who?', signal: new AbortController().signal }));

    expect(prompts[0]?.userPrompt).toContain('0.65\n');
    expect(prompts[0]?.userPrompt).not.toContain('0.649');
  });

  it.each([
    ['every part is below the threshold', [0.64]],
    ['nothing was found', []]
  ])('says "not covered" without calling the model when %s', async (_name, scores) => {
    const { ask, prompts } = prepareAsk({ scores });
    const events = await collectValues(await ask({ question: 'Who?', signal: new AbortController().signal }));

    expect(events).toMatchObject([{ type: 'done', isCovered: false, sources: [], usage: { answer: null } }]);
    expect(prompts).toEqual([]);
  });

  it('turns the marker of the model into "not covered" and never shows it', async () => {
    const events = await readEvents({ script: { texts: ['NOT', '_COV', 'ERED', '\n'] } });

    expect(events).toMatchObject([
      { type: 'done', isCovered: false, sources: [], usage: { answer: { inputTokens: 2_500 } } }
    ]);
  });

  it('gives back the text it held when that is not the marker', async () => {
    await expect(readTexts(['NO', 'TE: call ', 'her.'])).resolves.toEqual(['NOTE: call ', 'her.']);
  });

  it('gives a whole answer that looks like the beginning of the marker', async () => {
    await expect(readTexts(['N', 'O'])).resolves.toEqual(['NO']);
  });

  it('says that the answer was cut off by the token limit', async () => {
    const events = await readEvents({ script: { texts: ['Call '], isCutOff: true } });

    expect(events.at(-1)).toMatchObject({ type: 'done', isCovered: true, isCutOff: true });
  });

  it.each([
    ['the model fails in the middle', { texts: ['Call '], error: new UpstreamError({ message: 'x', status: null }) }],
    ['the model says nothing', { texts: [] }],
    ['the model gives only spaces', { texts: [' ', '\n'] }]
  ])('fails when %s', async (_name, script) => {
    await expect(readEvents({ script })).rejects.toMatchObject({ name: 'AnswerUnavailableError' });
  });

  it('does not call the model when the client left during the search', async () => {
    const { ask, prompts } = prepareAsk();

    await expect(ask({ question: 'Who?', signal: AbortSignal.abort() })).rejects.toMatchObject({ name: 'AbortError' });
    expect(prompts).toEqual([]);
  });

  it('lists a page once when several parts come from it', async () => {
    const events = await readEvents({ scores: [0.8, 0.7] });

    expect(events.at(-1)).toMatchObject({ sources: [{ url: 'https://example.com/a' }] });
  });
});
