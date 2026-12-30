// The built page, the real API and PostgreSQL; only the embedder and the model are fakes (apps/api-node/src/clients/fake-*).
import { expect, type Page, test } from '@playwright/test';

import {
  failFirstRequest,
  findAskButton,
  findQuestionBox,
  findSourceLink,
  LONG_ANSWER_QUESTION,
  ON_CALL_QUESTION,
  REFUSED_QUESTION,
  SERVER_ERROR
} from './askPage';

const ON_CALL_ANSWER = 'The support manager of the week is on call.';
// The fake model breaks off its first answer to a question with "fail" (fake-llm.ts).
const BROKEN_ANSWER_QUESTION = 'Why does the on call page fail?';
const LAST_STEP = 'Step 200.';

type AnswerSnapshot = {
  text: string;
  hasSources: boolean;
};

const askQuestion = async (page: Page, question: string) => {
  await findQuestionBox(page).fill(question);
  await findAskButton(page).click();
};

/** Remembers every state of the answer inside the page, so a short one cannot slip between two looks of the test. */
const recordAnswer = async (page: Page) => {
  return page.getByTestId('answer').evaluateHandle((element) => {
    const snapshots: AnswerSnapshot[] = [];

    const observer = new MutationObserver(() => {
      snapshots.push({ text: element.textContent, hasSources: document.querySelector('nav') !== null });
    });

    observer.observe(element, { childList: true, characterData: true, subtree: true });

    return snapshots;
  });
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('shows the text while it is being written, then the sources', async ({ page }) => {
  const recording = await recordAnswer(page);

  await askQuestion(page, ON_CALL_QUESTION);

  await expect(findSourceLink(page)).toHaveAttribute('href', 'https://handbook.gitlab.com/handbook/support/on-call/');
  await expect(page.getByTestId('answer')).toHaveText(ON_CALL_ANSWER);
  await expect(page.getByRole('link')).toHaveCount(1);

  const snapshots = await recording.jsonValue();
  const partialSnapshots = snapshots.filter(({ text }) => text !== '' && text !== ON_CALL_ANSWER);

  // The model writes 5 pieces, so 4 states come before the whole text. Two are enough to prove that nothing on the
  // way (the API, the proxy) keeps the text until the end.
  expect(partialSnapshots.length).toBeGreaterThanOrEqual(2);
  expect(partialSnapshots.every(({ text }) => ON_CALL_ANSWER.startsWith(text))).toBe(true);
  expect(partialSnapshots.some(({ hasSources }) => hasSources)).toBe(false);
});

test('says that the handbook does not cover the question', async ({ page }) => {
  await askQuestion(page, REFUSED_QUESTION);

  await expect(page.getByRole('status')).toContainText("doesn't cover this question");
  await expect(page.getByRole('link')).toHaveCount(0);
});

test('shows an error of the server, and Retry brings the answer', async ({ page }) => {
  await failFirstRequest(page);
  await askQuestion(page, ON_CALL_QUESTION);

  await expect(page.getByRole('alert')).toContainText(SERVER_ERROR.message);
  await page.getByRole('button', { name: 'Retry' }).click();

  await expect(page.getByTestId('answer')).toHaveText(ON_CALL_ANSWER);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('keeps the text of an answer that broke off, and Retry brings the whole one', async ({ page }) => {
  await askQuestion(page, BROKEN_ANSWER_QUESTION);

  await expect(page.getByRole('alert')).toContainText('Your question is kept.');
  await expect(page.getByTestId('answer')).toHaveText('The support manager');
  await page.getByRole('button', { name: 'Retry' }).click();

  await expect(page.getByTestId('answer')).toHaveText(ON_CALL_ANSWER);
});

test('stops in the middle of an answer and closes the request', async ({ page }) => {
  await askQuestion(page, LONG_ANSWER_QUESTION);
  await expect(page.getByTestId('answer')).toContainText('Step 1.');

  const closedRequest = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/api/ask'));

  await page.getByRole('button', { name: 'Stop' }).click();
  await closedRequest;

  await expect(page.getByRole('status')).toHaveText('Stopped.');
  await expect(page.getByTestId('answer')).toContainText('Step 1.');
  await expect(page.getByTestId('answer')).not.toContainText(LAST_STEP);
});
