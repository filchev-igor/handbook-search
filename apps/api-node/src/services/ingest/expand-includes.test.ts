import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PageParseError } from '@/utils/parse-page';

import { expandIncludes } from './expand-includes';

let temporaryDirectory = '';
let assetsDirectory = '';

const createFile = (relativePath: string, content: string) => {
  const filePath = path.join(assetsDirectory, relativePath);
  const directory = path.dirname(filePath);

  mkdirSync(directory, { recursive: true });
  writeFileSync(filePath, content);
};

const createInclude = (includePath: string) => {
  return `{{% include "${includePath}" %}}`;
};

const expand = async (markdown: string) => {
  const expanded = await expandIncludes({ markdown, assetsDirectory });

  return expanded.markdown;
};

beforeEach(() => {
  const directoryPrefix = path.join(tmpdir(), 'includes-');

  temporaryDirectory = mkdtempSync(directoryPrefix);
  assetsDirectory = path.join(temporaryDirectory, 'assets');
  createFile('includes/team.md', 'The team');
  createFile('secret.md', 'secret');
});

afterEach(() => {
  rmSync(temporaryDirectory, { recursive: true });
});

describe('expandIncludes', () => {
  it('puts the text of the file in the place of the include', async () => {
    const markdown = `Before\n\n${createInclude('includes/team.md')}\n\nAfter`;

    expect(await expand(markdown)).toBe('Before\n\nThe team\n\nAfter');
  });

  it('expands an include inside an included file, but skips and names a deeper one', async () => {
    createFile('includes/first.md', 'first {{% include "includes/second.md" %}}');
    createFile('includes/second.md', 'second {{% include "includes/team.md" %}}');
    const markdown = createInclude('includes/first.md');

    expect(await expandIncludes({ markdown, assetsDirectory })).toEqual({
      markdown: 'first second ',
      skippedIncludes: ['includes/team.md']
    });
  });

  it('stops at files that include each other', async () => {
    createFile('includes/circle.md', 'circle {{% include "includes/circle.md" %}}');

    expect(await expand(createInclude('includes/circle.md'))).toBe('circle circle ');
  });

  it('leaves an include inside a code block as an example', async () => {
    const markdown = `\`\`\`md\n${createInclude('includes/team.md')}\n\`\`\``;

    expect(await expand(markdown)).toContain(createInclude('includes/team.md'));
  });

  it.each(['secret.md', 'includes/../secret.md', '../../etc/passwd', '/etc/passwd', 'includes/missing.md'])(
    'refuses %s',
    async (includePath) => {
      await expect(expand(createInclude(includePath))).rejects.toThrow(PageParseError);
    }
  );

  it('refuses a symbolic link that leads out of the includes folder', async () => {
    const linkTarget = path.join(assetsDirectory, 'secret.md');
    const linkPath = path.join(assetsDirectory, 'includes', 'link.md');

    symlinkSync(linkTarget, linkPath);

    await expect(expand(createInclude('includes/link.md'))).rejects.toThrow(/leads out/);
  });
});
