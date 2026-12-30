// What only a real browser shows: the order of Tab, a held key, the width of the page and the running animations.
import { expect, type Page, test } from '@playwright/test';

import {
  failFirstRequest,
  findAskButton,
  findCopyButton,
  findQuestionBox,
  findSourceLink,
  LONG_ANSWER_QUESTION,
  ON_CALL_QUESTION,
  REFUSED_QUESTION
} from './askPage';

// The fake model waits before its answer when the question says "slow" (fake-llm.ts).
const SLOW_QUESTION = 'Why is the on call page slow?';
const TOO_LONG_QUESTION = 'word '.repeat(110);
const LATER_STEP = 'Step 5.';
const PHONE = { width: 360, height: 740 };

const sendWithEnter = async (page: Page, question: string) => {
  await findQuestionBox(page).fill(question);
  await page.keyboard.press('Enter');
};

/** A page wider than the screen would scroll sideways. */
const expectPhoneWidth = async (page: Page) => {
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);

  expect(pageWidth).toBe(PHONE.width);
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
  await expect(findSourceLink(page)).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(findAskButton(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(findCopyButton(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(findSourceLink(page)).toBeFocused();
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
  await expect(findSourceLink(page)).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(findCopyButton(page)).toBeFocused();
});

test('closes the tooltip of Copy with Escape under the pointer, and a click brings it back', async ({ page }) => {
  await sendWithEnter(page, ON_CALL_QUESTION);

  const tooltip = page.getByTestId('copy-tooltip');

  await findCopyButton(page).hover();
  await expect(tooltip).toBeVisible();

  // The pointer can go onto the tooltip without losing it.
  await tooltip.hover();
  await expect(tooltip).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();

  await findCopyButton(page).click();
  await expect(tooltip).toBeVisible();
});

test('fits a phone of 360 pixels in every state', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await expectPhoneWidth(page);

  await findQuestionBox(page).fill(TOO_LONG_QUESTION);
  await expect(page.getByText('of 500')).toBeVisible();
  await expectPhoneWidth(page);

  await sendWithEnter(page, SLOW_QUESTION);
  await expect(page.getByRole('status')).toContainText('Searching');
  await expectPhoneWidth(page);
  await page.getByRole('button', { name: 'Stop' }).click();

  await sendWithEnter(page, LONG_ANSWER_QUESTION);
  await expect(page.getByTestId('answer')).toContainText(LATER_STEP);
  await expectPhoneWidth(page);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('status')).toHaveText('Stopped.');
  await expectPhoneWidth(page);

  await failFirstRequest(page);
  await sendWithEnter(page, ON_CALL_QUESTION);
  await expect(page.getByRole('alert')).toBeVisible();
  await expectPhoneWidth(page);

  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(findSourceLink(page)).toBeVisible();
  await expectPhoneWidth(page);

  await sendWithEnter(page, REFUSED_QUESTION);
  await expect(page.getByRole('button', { name: 'Try other words' })).toBeVisible();
  await expectPhoneWidth(page);
});

test('moves nothing when the person asked the system for less motion', async ({ page }) => {
  await sendWithEnter(page, SLOW_QUESTION);
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();

  const usualAnimationCount = await countAnimations(page);

  // Proves that the page has something to switch off.
  expect(usualAnimationCount).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });

  const reducedAnimationCount = await countAnimations(page);

  expect(reducedAnimationCount).toBe(0);
});
