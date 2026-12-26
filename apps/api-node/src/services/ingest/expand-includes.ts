import { realpath } from 'node:fs/promises';
import path from 'node:path';

import { isInsideDirectory } from '@/utils/is-inside-directory';
import { PageParseError } from '@/utils/parse-page';
import { splitSegments } from '@/utils/split-blocks';

import { readTextFile } from './read-text-file';

const INCLUDE_PATTERN = /\{\{%\s*include\s+"([^"]+)"\s*%\}\}/;
const INCLUDES_FOLDER = 'includes';
// A page may include a file, and that file one more; deeper ones are left out. This also stops a circle of files.
const MAX_INCLUDE_DEPTH = 2;

type IncludeOptions = {
  markdown: string;
  assetsDirectory: string;
  depth?: number;
};

type IncludeSource = {
  includePath: string;
  assetsDirectory: string;
};

const findRealPath = async (filePath: string) => {
  try {
    return await realpath(filePath);
  } catch (error) {
    throw new PageParseError('An included file does not exist', { cause: error });
  }
};

/** The handbook is data we do not control: a path such as `includes/../../.env` must never be read. */
const resolveIncludePath = async ({ includePath, assetsDirectory }: IncludeSource) => {
  const includesDirectory = path.join(assetsDirectory, INCLUDES_FOLDER);
  const filePath = path.resolve(assetsDirectory, includePath);

  if (!isInsideDirectory({ directory: includesDirectory, targetPath: filePath })) {
    throw new PageParseError('An include leads out of assets/includes');
  }

  // The second check is for symbolic links: the path looks right, but the real file is somewhere else.
  const realIncludesDirectory = await findRealPath(includesDirectory);
  const realFilePath = await findRealPath(filePath);

  if (!isInsideDirectory({ directory: realIncludesDirectory, targetPath: realFilePath })) {
    throw new PageParseError('An include leads out of assets/includes');
  }

  return realFilePath;
};

const expandText = async ({ markdown, assetsDirectory, depth = 1 }: IncludeOptions): Promise<string> => {
  // With one group in the pattern, `split` puts the include paths at the odd places between the texts.
  const parts = markdown.split(INCLUDE_PATTERN);
  const expandedParts: string[] = [];

  for (const [i, part] of parts.entries()) {
    const isIncludePath = i % 2 === 1;

    if (isIncludePath) {
      const filePath = await resolveIncludePath({ includePath: part, assetsDirectory });
      const includedText = await readTextFile(filePath);
      const expandedText = await expandIncludes({ markdown: includedText, assetsDirectory, depth: depth + 1 });

      expandedParts.push(expandedText);
    } else {
      expandedParts.push(part);
    }
  }

  return expandedParts.join('');
};

/** Puts the text of `{{% include "includes/file.md" %}}` in its place; an include inside a code block is an example. */
export const expandIncludes = async ({ markdown, assetsDirectory, depth = 1 }: IncludeOptions): Promise<string> => {
  if (depth > MAX_INCLUDE_DEPTH || !INCLUDE_PATTERN.test(markdown)) {
    return markdown;
  }

  const expandedTexts: string[] = [];

  for (const { isCode, text } of splitSegments(markdown)) {
    const expandedText = isCode ? text : await expandText({ markdown: text, assetsDirectory, depth });

    expandedTexts.push(expandedText);
  }

  return expandedTexts.join('\n');
};
