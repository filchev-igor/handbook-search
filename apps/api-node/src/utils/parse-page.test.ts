import { describe, expect, it } from 'vitest';

import { PageParseError, parsePage } from './parse-page';

const createFile = (frontmatter: string) => {
  return `---\n${frontmatter}\n---\n\nFirst paragraph.\n`;
};

describe('parsePage', () => {
  it('separates the title from the body', () => {
    const page = parsePage(createFile('title: "Support: hours"\ndescription: Text'));

    expect(page).toEqual({ title: 'Support: hours', body: '\nFirst paragraph.\n' });
  });

  it('accepts `Title` with a capital letter and a title that is a number', () => {
    expect(parsePage(createFile('Title: Support')).title).toBe('Support');
    expect(parsePage(createFile('title: 2026')).title).toBe('2026');
  });

  it('decodes HTML entities in the title', () => {
    expect(parsePage(createFile('title: Templates &amp; Tools')).title).toBe('Templates & Tools');
  });

  it('reads a file with Windows line endings and a byte order mark', () => {
    const fileContent = `\uFEFF${createFile('title: Support').replaceAll('\n', '\r\n')}`;

    expect(parsePage(fileContent)).toEqual({ title: 'Support', body: '\nFirst paragraph.\n' });
  });

  it('leaves a horizontal line in the body alone', () => {
    const page = parsePage('---\ntitle: Support\n---\nBefore\n\n---\n\nAfter');

    expect(page.body).toBe('Before\n\n---\n\nAfter');
  });

  it.each([
    ['no frontmatter', '# Support\n'],
    ['no title', createFile('description: Text')],
    ['an empty title', createFile('title: ""')],
    ['broken YAML', createFile('title: "Support')]
  ])('throws a PageParseError for a page with %s', (_problem, fileContent) => {
    expect(() => parsePage(fileContent)).toThrow(PageParseError);
  });
});
