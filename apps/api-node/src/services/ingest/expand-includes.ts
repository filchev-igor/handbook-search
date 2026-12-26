import { realpath } from 'node:fs/promises';
import path from 'node:path';

import { isInsideDirectory } from '@/utils/is-inside-directory';
import { PageParseError } from '@/utils/parse-page';
import { splitSegments } from '@/utils/split-blocks';

import { readTextFile } from './read-text-file';

const INCLUDE_PATTERN = /\{\{%\s*include\s+"([^"]+)"\s*%\}\}/;
const INCLUDES_FOLDER = 'includes';
// A page may include a file, and that file one more; deeper ones are skipped and reported. This also stops a circle.
const MAX_INCLUDE_DEPTH = 2;

type IncludeOptions = {
  markdown: string;
  assetsDirectory: string;
  depth?: number;
};

type ExpandedMarkdown = {
  markdown: string;
  // Paths of the includes that were too deep.
  skippedIncludes: string[];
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

const expandText = async ({ markdown, assetsDirectory, depth = 1 }: IncludeOptions): Promise<ExpandedMarkdown> => {
  // With one group in the pattern, `split` puts the include paths at the odd places between the texts.
  const parts = markdown.split(INCLUDE_PATTERN);
  const expandedParts: string[] = [];
  const skippedIncludes: string[] = [];

  for (const [i, part] of parts.entries()) {
    const isIncludePath = i % 2 === 1;

    if (!isIncludePath) {
      expandedParts.push(part);
    } else if (depth > MAX_INCLUDE_DEPTH) {
      skippedIncludes.push(part);
    } else {
      const filePath = await resolveIncludePath({ includePath: part, assetsDirectory });
      const includedText = await readTextFile(filePath);
      const included = await expandIncludes({ markdown: includedText, assetsDirectory, depth: depth + 1 });

      expandedParts.push(included.markdown);
      skippedIncludes.push(...included.skippedIncludes);
    }
  }

  return { markdown: expandedParts.join(''), skippedIncludes };
};

/** Puts the text of `{{% include "includes/file.md" %}}` in its place; an include inside a code block is an example. */
export const expandIncludes = async ({
  markdown,
  assetsDirectory,
  depth = 1
}: IncludeOptions): Promise<ExpandedMarkdown> => {
  if (!INCLUDE_PATTERN.test(markdown)) {
    return { markdown, skippedIncludes: [] };
  }

  const expandedTexts: string[] = [];
  const skippedIncludes: string[] = [];

  for (const { isCode, text } of splitSegments(markdown)) {
    if (isCode) {
      expandedTexts.push(text);
      continue;
    }

    const expanded = await expandText({ markdown: text, assetsDirectory, depth });

    expandedTexts.push(expanded.markdown);
    skippedIncludes.push(...expanded.skippedIncludes);
  }

  return { markdown: expandedTexts.join('\n'), skippedIncludes };
};
