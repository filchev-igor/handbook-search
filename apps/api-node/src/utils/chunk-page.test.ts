import { describe, expect, it } from 'vitest';

import { chunkPage } from './chunk-page';

// 25 tokens are 100 characters; a section below 25 characters is short.
const TEST_CHUNK_SIZE_TOKENS = 25;
const TEST_CHUNK_CHARACTERS = 100;

const createChunks = (...blocks: string[]) => {
  const page = { title: 'Support', body: blocks.join('\n\n') };

  return chunkPage({ page, chunkSizeTokens: TEST_CHUNK_SIZE_TOKENS });
};

const createText = (word: string) => {
  return `${word} `.repeat(6).trim();
};

describe('chunkPage', () => {
  it('makes a chunk per section with its path and position', () => {
    const intro = createText('intro');
    const hours = createText('hours');
    const weekend = createText('weekend');

    expect(createChunks(intro, '## Hours', hours, '### Weekend', weekend, '## Tools', intro)).toEqual([
      { position: 0, headingPath: 'Support', content: intro },
      { position: 1, headingPath: 'Support > Hours', content: `## Hours\n\n${hours}` },
      { position: 2, headingPath: 'Support > Hours > Weekend', content: `### Weekend\n\n${weekend}` },
      { position: 3, headingPath: 'Support > Tools', content: `## Tools\n\n${intro}` }
    ]);
  });

  it('keeps a heading without text only in the path of its subsections', () => {
    const chunks = createChunks('## Hours', '### Weekend', createText('weekend'));

    expect(chunks.map((chunk) => chunk.headingPath)).toEqual(['Support > Hours > Weekend']);
  });

  it('cleans markup from the path and does not repeat the page title', () => {
    const chunks = createChunks('# Support', '## **Our** [`team`](/team) {#our-team}', createText('people'));

    expect(chunks.map((chunk) => chunk.headingPath)).toEqual(['Support > Our team']);
  });

  it('cuts a long section between paragraphs; all pieces share the path', () => {
    const first = 'a'.repeat(60);
    const second = 'b'.repeat(60);
    const chunks = createChunks('## Hours', first, second);

    expect(chunks).toEqual([
      { position: 0, headingPath: 'Support > Hours', content: `## Hours\n\n${first}` },
      { position: 1, headingPath: 'Support > Hours', content: second }
    ]);
  });

  it('keeps the heading with the first text of a block above the limit', () => {
    const [firstChunk] = createChunks('## Hours', 'word '.repeat(60));

    expect(firstChunk?.content).toMatch(/^## Hours\n\nword word/);
  });

  it.each([
    ['lines', 'row of a table\n'.repeat(30)],
    ['words', 'word '.repeat(80)],
    ['characters', 'x'.repeat(450)]
  ])('never goes above the limit and loses no text when it cuts %s', (_border, text) => {
    const chunks = createChunks('## Hours', text);
    const joinedContent = chunks.map((chunk) => chunk.content).join('');
    const originalContent = `## Hours${text}`;
    const withoutSpaces = (value: string) => value.replaceAll(/\s/g, '');

    expect(Math.max(...chunks.map((chunk) => chunk.content.length))).toBeLessThanOrEqual(TEST_CHUNK_CHARACTERS);
    expect(withoutSpaces(joinedContent)).toBe(withoutSpaces(originalContent));
  });

  it('joins short sections of one parent under the path of the parent', () => {
    const chunks = createChunks('## Hours', '### Monday', '9-17', '### Friday', '9-15');

    expect(chunks).toEqual([
      { position: 0, headingPath: 'Support > Hours', content: '### Monday\n\n9-17\n\n### Friday\n\n9-15' }
    ]);
  });

  it('does not join short sections of different parents', () => {
    const chunks = createChunks('## Hours', '### Monday', '9-17', '## Tools', '### Chat', 'Slack');

    expect(chunks.map((chunk) => chunk.headingPath)).toEqual(['Support > Hours > Monday', 'Support > Tools > Chat']);
  });

  it('does not join a short piece of a cut section to its neighbour', () => {
    const chunks = createChunks('## Hours', 'a'.repeat(85), 'tail', '### Chat', 'Slack');

    expect(chunks.map((chunk) => chunk.headingPath)).toEqual([
      'Support > Hours',
      'Support > Hours',
      'Support > Hours > Chat'
    ]);
  });

  it('returns no chunks for a page without text', () => {
    expect(createChunks('{{% include "file.md" %}}', '## Empty')).toEqual([]);
  });
});
