// Test helpers shared by the tests of the three LLM clients.
import type { LlmClient } from '@/types/llm';
import { collectValues } from '@/utils/collect-values';

export const API_KEY = 'secret-key';
export const PROMPT = { systemPrompt: 'Use only the sources.', userPrompt: 'Who is on call?' };

/** What every client makes of its own "The manager." events. */
export const TEXT_RESULT = [
  { type: 'text', text: 'The ' },
  { type: 'text', text: 'manager.' }
];

export const formatServerSentEvents = (events: object[]) => {
  return events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('');
};

export const readAnswer = (client: LlmClient) => {
  return collectValues(client.streamAnswer(PROMPT));
};
