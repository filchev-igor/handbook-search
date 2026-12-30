import { onlineManager } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFakeStream, Providers, stubServer } from '@/ui/testUtils';

import { AskPage } from './AskPage';

const QUESTION = 'Who is on call?';
const SOURCE = { title: 'On-Call Guide', url: 'https://handbook.gitlab.com/handbook/support/on-call/' };
const DONE = { isCovered: true, isCutOff: false, sources: [SOURCE] };
const SERVER_ERROR = { status: 503, code: 'SEARCH_UNAVAILABLE', message: 'The search is not available right now.' };

const renderPage = () => {
  return render(
    <Providers>
      <AskPage />
    </Providers>
  );
};

const findQuestionBox = () => {
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Ask the Support handbook' });
};

/** The status is on the page twice: for a screen reader and for the eye. */
const waitForStatus = async (text: string | RegExp) => {
  await screen.findByText(text, { selector: '[role="status"]' });
};

const askQuestion = async (question = QUESTION) => {
  const user = userEvent.setup();
  const questionBox = findQuestionBox();

  await user.clear(questionBox);
  await user.type(questionBox, question);
  await user.click(screen.getByRole('button', { name: 'Ask' }));

  return user;
};

afterEach(() => {
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
});

describe('AskPage', () => {
  it('shows the search, then the text as it comes, then the sources', async () => {
    const { send, respond } = createFakeStream();
    const { questions } = stubServer([respond]);

    renderPage();
    await askQuestion();
    await waitForStatus('Searching 312 pages');

    // Both pairs of stars are cut in two by the stream.
    send({ name: 'token', content: { text: 'The *' } });
    await screen.findByText('The *');
    expect(screen.getByRole('status').textContent).toBe('Writing the answer');
    expect(screen.queryByRole('link')).toBeNull();

    send({ name: 'token', content: { text: '*manager*' } });
    await screen.findByText('*manager*');
    expect(screen.getByTestId('answer').textContent).toBe('The **manager*');
    send({ name: 'token', content: { text: '* of the week.' } });
    send({ name: 'done', content: DONE });

    const link = await screen.findByRole('link', { name: SOURCE.title });

    expect(link.getAttribute('href')).toBe(SOURCE.url);
    expect(screen.getByText('manager').closest('strong')).not.toBeNull();
    expect(screen.getByTestId('answer').textContent).toBe('The manager of the week.');
    expect(screen.getByRole('status').textContent).toContain('Done.');
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(questions).toEqual([{ question: QUESTION }]);
  });

  it('says that the handbook does not cover the question', async () => {
    const { send, respond } = createFakeStream();

    stubServer([respond]);
    renderPage();
    await askQuestion();
    send({ name: 'done', content: { isCovered: false, isCutOff: false, sources: [] } });

    await waitForStatus(/doesn't cover this question/);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says that the end of a cut off answer is missing', async () => {
    const { send, respond } = createFakeStream();

    stubServer([respond]);
    renderPage();
    await askQuestion();
    send({ name: 'token', content: { text: 'A long' } });
    send({ name: 'done', content: { ...DONE, isCutOff: true } });

    await waitForStatus(/its end is missing/);
  });

  it('shows the error of the server, and Retry sends the same question again', async () => {
    const { send, respond } = createFakeStream();
    const { questions } = stubServer([() => Response.json(SERVER_ERROR, { status: 503 }), respond]);

    renderPage();

    const user = await askQuestion();
    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(SERVER_ERROR.message);
    expect(findQuestionBox().value).toBe(QUESTION);

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.queryByRole('alert')).toBeNull();
    send({ name: 'done', content: DONE });

    await screen.findByRole('link', { name: SOURCE.title });
    expect(questions).toEqual([{ question: QUESTION }, { question: QUESTION }]);
  });

  it('keeps the text that came before a failure in the middle', async () => {
    const { send, respond } = createFakeStream();

    stubServer([respond]);
    renderPage();
    await askQuestion();
    send({ name: 'token', content: { text: 'The manager' } });
    send({ name: 'error', content: SERVER_ERROR });

    await screen.findByRole('alert');
    expect(screen.getByTestId('answer').textContent).toBe('The manager');
  });

  it('stops the request and keeps the text when Stop is pressed', async () => {
    const { send, respond } = createFakeStream();
    const { signals } = stubServer([respond]);

    renderPage();

    const user = await askQuestion();

    send({ name: 'token', content: { text: 'The manager' } });
    await screen.findByText('The manager');
    await user.click(screen.getByRole('button', { name: 'Stop' }));

    await waitForStatus('Stopped.');
    expect(signals[0]?.aborted).toBe(true);
    expect(screen.getByTestId('answer').textContent).toBe('The manager');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('sends nothing with Enter while an answer is written; after Stop the new question gets its own answer', async () => {
    const oldStream = createFakeStream();
    const newStream = createFakeStream();
    const { questions, signals } = stubServer([oldStream.respond, newStream.respond]);

    renderPage();

    const user = await askQuestion('Old question');
    const questionBox = findQuestionBox();

    oldStream.send({ name: 'token', content: { text: 'Old text' } });
    await screen.findByText('Old text');

    await user.clear(questionBox);
    await user.type(questionBox, 'New question{Enter}');
    expect(questions).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);
    expect(questionBox.value).toBe('New question');

    await user.click(screen.getByRole('button', { name: 'Stop' }));
    await user.type(questionBox, '{Enter}');
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false]);
    oldStream.send({ name: 'token', content: { text: ' and more' } });
    newStream.send({ name: 'token', content: { text: 'New text' } });

    await screen.findByText('New text');
    expect(screen.getByTestId('answer').textContent).toBe('New text');
    expect(screen.getByRole('status').textContent).toBe('Writing the answer');
  });

  it('cancels the question when the page goes away', async () => {
    const { respond } = createFakeStream();
    const { signals } = stubServer([respond]);
    const { unmount } = renderPage();

    await askQuestion();
    unmount();

    expect(signals[0]?.aborted).toBe(true);
  });

  it('asks also when the browser says it is offline, instead of waiting in silence', async () => {
    const { respond } = createFakeStream();
    const { questions } = stubServer([respond]);

    onlineManager.setOnline(false);
    renderPage();
    await askQuestion();

    expect(questions).toHaveLength(1);
  });
});
