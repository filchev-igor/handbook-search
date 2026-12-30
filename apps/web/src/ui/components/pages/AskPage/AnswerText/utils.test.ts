import { describe, expect, it } from 'vitest';

import { getPlainText, parseAnswer } from './utils';

const createPlainParts = (text: string) => {
  return [{ text, isBold: false }];
};

describe('parseAnswer', () => {
  it('makes the text between two ** bold', () => {
    const blocks = parseAnswer('Shifts in **APAC** and EMEA');

    expect(blocks).toEqual([
      {
        kind: 'text',
        parts: [
          { text: 'Shifts in ', isBold: false },
          { text: 'APAC', isBold: true },
          { text: ' and EMEA', isBold: false }
        ]
      }
    ]);
  });

  it('keeps ** as text until its pair comes', () => {
    const blocks = parseAnswer('Shifts in **AP');

    expect(blocks).toEqual([{ kind: 'text', parts: [{ text: 'Shifts in **AP', isBold: false }] }]);
  });

  it('leaves ** with spaces around it as it is', () => {
    const blocks = parseAnswer('2 ** 3 ** 4');

    expect(blocks).toEqual([{ kind: 'text', parts: [{ text: '2 ** 3 ** 4', isBold: false }] }]);
  });

  it.each([
    ['a pair closed on the next line', 'The **manager\nof** the week'],
    ['one star', 'The *manager* is on call'],
    ['a heading, code and a link', '# Title `code` [page](https://example.com)'],
    ['line breaks and empty lines inside a text', 'One\ntwo\n\nthree']
  ])('keeps as plain text: %s', (_name, text) => {
    const parts = createPlainParts(text);

    expect(parseAnswer(text)).toEqual([{ kind: 'text', parts }]);
  });

  it.each([
    ['dashes', '- One\n- Two'],
    ['stars, also with more spaces', '* One\n*   Two']
  ])('makes a list from lines with %s', (_name, text) => {
    const items = [createPlainParts('One'), createPlainParts('Two')];

    expect(parseAnswer(text)).toEqual([{ kind: 'bullet', start: 1, items }]);
  });

  it('drops the empty lines around a list', () => {
    const blocks = parseAnswer('Steps:\n\n- One\n\nThat is all.');

    expect(blocks).toEqual([
      { kind: 'text', parts: createPlainParts('Steps:') },
      { kind: 'bullet', start: 1, items: [createPlainParts('One')] },
      { kind: 'text', parts: createPlainParts('That is all.') }
    ]);
  });

  it('starts a numbered list at its first number', () => {
    const blocks = parseAnswer('3. Three\n4. Four');

    expect(blocks).toEqual([
      {
        kind: 'number',
        start: 3,
        items: [[{ text: 'Three', isBold: false }], [{ text: 'Four', isBold: false }]]
      }
    ]);
  });

  it('keeps HTML as plain text', () => {
    const blocks = parseAnswer('<script>alert(1)</script>');

    expect(blocks).toEqual([{ kind: 'text', parts: [{ text: '<script>alert(1)</script>', isBold: false }] }]);
  });
});

describe('getPlainText', () => {
  it('drops the stars of bold text and the marks and numbers of lists', () => {
    const plainText = getPlainText('The **manager**:\n\n- **One**\n- Two\n\nThen:\n1. Three\n2. Four');

    expect(plainText).toBe('The manager:\n\nOne\nTwo\n\nThen:\n\nThree\nFour');
  });

  it('keeps what the page shows as it is: line breaks, code and stars without a pair', () => {
    const text = 'Run `a * b`\n2 ** 3\n\n# Title';

    expect(getPlainText(text)).toBe(text);
  });
});
