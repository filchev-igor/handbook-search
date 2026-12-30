// The ways to the question field from other places of the page.
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFakeStream, stubServer } from '@/ui/testUtils';

import { EXAMPLE_QUESTIONS } from './constants';
import { askQuestion, COVERED_OUTCOME, findQuestionBox, REFUSED_OUTCOME, renderPage } from './testPage';

const [EXAMPLE = ''] = EXAMPLE_QUESTIONS;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('question field of AskPage', () => {
  it('gets the text of an example and the cursor, but the question is not sent', async () => {
    const { questions } = stubServer([]);

    renderPage();
    await userEvent.click(screen.getByRole('button', { name: EXAMPLE }));

    expect(findQuestionBox().value).toBe(EXAMPLE);
    expect(document.activeElement).toBe(findQuestionBox());
    expect(questions).toHaveLength(0);
  });

  it('gets the cursor with `/` from anywhere on the page, and `/` can still be typed into it', async () => {
    renderPage();
    await userEvent.keyboard('/');

    expect(document.activeElement).toBe(findQuestionBox());
    expect(findQuestionBox().value).toBe('');

    await userEvent.keyboard('a/b');
    expect(findQuestionBox().value).toBe('a/b');
  });

  it('leaves Ctrl+/ to the browser', async () => {
    renderPage();
    await userEvent.keyboard('{Control>}/{/Control}');

    expect(document.activeElement).toBe(document.body);
  });

  it('gets the cursor from "Ask another question" under a finished answer', async () => {
    const { send, respond } = createFakeStream();

    stubServer([respond]);
    renderPage();

    const user = await askQuestion();

    expect(screen.queryByText('Try asking')).toBeNull();
    send({ name: 'token', content: { text: 'The manager' } });
    send({ name: 'done', content: COVERED_OUTCOME });
    await user.click(await screen.findByRole('button', { name: 'Ask another question' }));

    expect(document.activeElement).toBe(findQuestionBox());
  });

  it('has the examples below it again after a question that is not covered', async () => {
    const { send, respond } = createFakeStream();

    stubServer([respond]);
    renderPage();
    await askQuestion();
    send({ name: 'done', content: REFUSED_OUTCOME });

    expect(await screen.findByText('Try asking')).toBeDefined();
  });
});
