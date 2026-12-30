// What the end-to-end tests share: the questions the fake model knows (fake-llm.ts) and the parts of the page.
import type { Page } from '@playwright/test';

export const ON_CALL_QUESTION = 'Who is on call at the weekend?';
export const LONG_ANSWER_QUESTION = 'How do I send an expense report?';
export const REFUSED_QUESTION = 'How do I bake bread?';
export const SERVER_ERROR = {
  status: 503,
  code: 'SEARCH_UNAVAILABLE',
  message: 'The search is not available right now.'
};

export const findQuestionBox = (page: Page) => {
  return page.getByRole('textbox', { name: 'Ask the Support handbook' });
};

export const findAskButton = (page: Page) => {
  return page.getByRole('button', { name: 'Ask', exact: true });
};

export const findCopyButton = (page: Page) => {
  return page.getByRole('button', { name: 'Copy answer' });
};

export const findSourceLink = (page: Page) => {
  return page.getByRole('link', { name: 'Support On-Call Guide' });
};

/** Only the first request fails; the second one reaches the real API. */
export const failFirstRequest = async (page: Page) => {
  const { status } = SERVER_ERROR;

  await page.route('**/api/ask', (route) => route.fulfill({ status, json: SERVER_ERROR }), { times: 1 });
};
