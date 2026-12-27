import { describe, expect, it } from 'vitest';

import { splitServerSentEvents } from './splitServerSentEvents';

describe('splitServerSentEvents', () => {
  it('reads the name and the content of every whole message', () => {
    const { messages, rest } = splitServerSentEvents('event: token\ndata: {"text":"a"}\n\nevent: done\ndata: {}\n\n');

    expect(messages).toEqual([
      { name: 'token', content: '{"text":"a"}' },
      { name: 'done', content: '{}' }
    ]);
    expect(rest).toBe('');
  });

  it('keeps a message without its end for the next piece', () => {
    const { messages, rest } = splitServerSentEvents('event: token\ndata: {"text":"a"}\n\nevent: do');

    expect(messages).toHaveLength(1);
    expect(rest).toBe('event: do');
  });

  it('gives no message for a text without an end', () => {
    expect(splitServerSentEvents('event: token\n')).toEqual({ messages: [], rest: 'event: token\n' });
  });

  it('gives a comment an empty name, so it can be ignored', () => {
    expect(splitServerSentEvents(': ping\n\n').messages).toEqual([{ name: '', content: '' }]);
  });
});
