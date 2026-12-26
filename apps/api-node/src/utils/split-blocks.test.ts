import { describe, expect, it } from 'vitest';

import { splitBlocks } from './split-blocks';

const readTexts = (markdown: string) => {
  return splitBlocks(markdown).map((block) => block.text);
};

describe('splitBlocks', () => {
  it('separates headings and paragraphs', () => {
    expect(splitBlocks('## Hours\nOpen\nall day\n\nSecond')).toEqual([
      { headingLevel: 2, text: '## Hours' },
      { headingLevel: 0, text: 'Open\nall day' },
      { headingLevel: 0, text: 'Second' }
    ]);
  });

  it.each([
    ['a plain fence', '```bash\n# comment\n\nls\n```'],
    ['a fence indented in a list', '   ```bash\n   # comment\n\n   ls\n   ```'],
    ['a fence on the line of a list item', '- ```bash\n  # comment\n\n  ls\n  ```'],
    ['a longer fence with a shorter one inside', '````md\n```\n# comment\n```\n````'],
    ['a fence that is never closed', '~~~\n# comment\n\nls']
  ])('keeps %s as one block and finds no heading in it', (_kind, code) => {
    expect(splitBlocks(code)).toEqual([{ headingLevel: 0, text: code }]);
  });

  it('does not take inline code with three backticks for a fence', () => {
    expect(readTexts('```ls``` lists files\n\n## Next')).toEqual(['```ls``` lists files', '## Next']);
  });

  it('keeps the text of name, label and alert shortcodes and removes the others', () => {
    const markdown = [
      '- Lead: {{< member-by-name "Ada Example" >}}',
      '{{< label name="Visibility: Audit" color="#E24329" >}}',
      '{{% alert title="Note" color="primary" %}}',
      'Be kind.',
      '{{% /alert %}}',
      '{{% include "includes/file.md" %}}'
    ].join('\n');

    expect(readTexts(markdown)).toEqual(['- Lead: Ada Example\nVisibility: Audit\nNote\nBe kind.']);
  });

  it('leaves out an alert without a title but keeps its text', () => {
    expect(readTexts('{{% alert color="primary" %}}\n\nBe kind.\n\n{{% /alert %}}')).toEqual(['Be kind.']);
  });

  it('removes a comment together with the heading and the code inside it', () => {
    expect(readTexts('Before\n\n<!-- ## Old\n```\ncode\n```\n-->\n\nAfter')).toEqual(['Before', 'After']);
  });

  it('keeps shortcodes and comments that are part of a code example', () => {
    const code = '```md\n{{< note >}}\n<!-- hidden -->\n```';

    expect(readTexts(code)).toEqual([code]);
  });

  it('drops divider lines but not the separator of a table', () => {
    expect(readTexts('Before\n\n---\n\n| a |\n| --- |\n| b |')).toEqual(['Before', '| a |\n| --- |\n| b |']);
  });

  it('decodes HTML entities in headings and text, but not in code', () => {
    const code = '```xml\n<a title="&quot;&amp;">\n```';
    const markdown = `## Technology &amp; AI\n\nPart of Technology &amp; AI\n\n${code}`;

    expect(readTexts(markdown)).toEqual(['## Technology & AI', 'Part of Technology & AI', code]);
  });

  it('does not take a decoded character for a heading, and drops a block of spaces', () => {
    expect(splitBlocks('&#35; one\n\n&nbsp;')).toEqual([{ headingLevel: 0, text: '# one' }]);
  });
});
