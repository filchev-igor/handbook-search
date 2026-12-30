// What only a real browser shows: the order of Tab, a held key, the width of the page and the running animations.
import { expect, type Page, test } from '@playwright/test';

const ON_CALL_QUESTION = 'Who is on call at the weekend?';
const LONG_ANSWER_QUESTION = 'How do I send an expense report?';
const REFUSED_QUESTION = 'How do I bake bread?';
// The fake model waits before its answer when the question says "slow" (fake-llm.ts).
const SLOW_QUESTION = 'Why is the on call page slow?';
const TOO_LONG_QUESTION = 'word '.repeat(110);
const LATER_STEP = 'Step 5.';
const SERVER_ERROR = { status: 503, code: 'SEARCH_UNAVAILABLE', message: 'The search is not available right now.' };
const PHONE = { width: 360, height: 740 };

const findQuestionBox = (page: Page) => {
  return page.getByRole('textbox', { name: 'Ask the Support handbook' });
};

const findAskButton = (page: Page) => {
  return page.getByRole('button', { name: 'Ask', exact: true });
};

const failFirstRequest = async (page: Page) => {
  await page.route('**/api/ask', (route) => route.fulfill({ status: 503, json: SERVER_ERROR }), { times: 1 });
};

const sendWithEnter = async (page: Page, question: string) => {
  await findQuestionBox(page).fill(question);
  await page.keyboard.press('Enter');
};

const readPageWidth = async (page: Page) => {
  return page.evaluate(() => document.documentElement.scrollWidth);
};

const countAnimations = async (page: Page) => {
  return page.evaluate(() => document.getAnimations().length);
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('goes from the question to the sources and back with the keyboard only', async ({ page }) => {
  await page.keyboard.press('Tab');
  await expect(findQuestionBox(page)).toBeFocused();

  await page.keyboard.type(ON_CALL_QUESTION);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Support On-Call Guide' })).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(findAskButton(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Support On-Call Guide' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Ask another question' })).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(findQuestionBox(page)).toBeFocused();
});

test('stops an answer with the keyboard', async ({ page }) => {
  await sendWithEnter(page, LONG_ANSWER_QUESTION);
  await expect(page.getByTestId('answer')).toContainText('Step 1.');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Stop' })).toBeFocused();
  await page.keyboard.press('Space');

  await expect(page.getByRole('status')).toHaveText('Stopped.');
});

test('sends one question when Enter is held on the button, and does not stop its answer', async ({ page }) => {
  const askedUrls: string[] = [];

  page.on('request', (request) => {
    if (request.url().endsWith('/api/ask')) {
      askedUrls.push(request.url());
    }
  });

  await findQuestionBox(page).fill(LONG_ANSWER_QUESTION);
  await findAskButton(page).focus();

  // The second and the third `down` without an `up` are repeats, as from a key that is held.
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');

  await expect(page.getByTestId('answer')).toContainText(LATER_STEP);
  expect(askedUrls).toHaveLength(1);
});

test('moves the focus to the answer after Retry', async ({ page }) => {
  await failFirstRequest(page);
  await sendWithEnter(page, ON_CALL_QUESTION);

  await page.getByRole('button', { name: 'Retry' }).focus();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('region', { name: 'Answer' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Support On-Call Guide' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Copy answer' })).toBeFocused();
});

test('closes the tooltip of Copy with Escape, also when only the pointer is on it', async ({ page }) => {
  await sendWithEnter(page, ON_CALL_QUESTION);

  const copyButton = page.getByRole('button', { name: 'Copy answer' });
  const tooltip = page.getByTestId('copy-tooltip');

  await copyButton.hover();
  await expect(tooltip).toBeVisible();

  // The pointer can go onto the tooltip without losing it.
  await tooltip.hover();
  await expect(tooltip).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
});

test('fits a phone of 360 pixels in every state', async ({ page }) => {
  await page.setViewportSize(PHONE);
  expect(await readPageWidth(page)).toBe(PHONE.width);

  await findQuestionBox(page).fill(TOO_LONG_QUESTION);
  await expect(page.getByText('of 500')).toBeVisible();
  expect(await readPageWidth(page)).toBe(PHONE.width);

  await failFirstRequest(page);
  await sendWithEnter(page, ON_CALL_QUESTION);
  await expect(page.getByRole('alert')).toBeVisible();
  expect(await readPageWidth(page)).toBe(PHONE.width);

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('link', { name: 'Support On-Call Guide' })).toBeVisible();
  expect(await readPageWidth(page)).toBe(PHONE.width);

  await sendWithEnter(page, REFUSED_QUESTION);
  await expect(page.getByRole('button', { name: 'Try other words' })).toBeVisible();
  expect(await readPageWidth(page)).toBe(PHONE.width);
});

test('moves nothing when the person asked the system for less motion', async ({ page }) => {
  await sendWithEnter(page, SLOW_QUESTION);
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  // Proves that the page has something to switch off.
  expect(await countAnimations(page)).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await countAnimations(page)).toBe(0);
});
