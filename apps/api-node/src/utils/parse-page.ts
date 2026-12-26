import { parse } from 'yaml';
import { z } from 'zod';

import { decodeEntities } from './decode-entities';

const FRONTMATTER_PATTERN = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;

const frontmatterSchema = z.object({
  // An unquoted title such as `title: 2026` is a number in YAML.
  title: z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1))
});

export type Page = {
  title: string;
  body: string;
};

export class PageParseError extends Error {
  override name = 'PageParseError';
}

const readFrontmatter = (source: string): unknown => {
  try {
    return parse(source);
  } catch (error) {
    throw new PageParseError('The frontmatter is not valid YAML', { cause: error });
  }
};

// Some pages write `Title:` instead of `title:`.
const lowerCaseKeys = (frontmatter: unknown) => {
  const fields = frontmatter ?? {};
  const entries = Object.entries(fields).map(([key, value]) => [key.toLowerCase(), value as unknown]);

  return Object.fromEntries(entries) as unknown;
};

/** Splits a handbook file into the title from its frontmatter and the markdown body. */
export const parsePage = (fileContent: string): Page => {
  const text = fileContent.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  const [frontmatterBlock = '', frontmatterSource] = FRONTMATTER_PATTERN.exec(text) ?? [];

  if (frontmatterSource === undefined) {
    throw new PageParseError('The page has no frontmatter');
  }

  const frontmatter = readFrontmatter(frontmatterSource);
  const lowerCaseFrontmatter = lowerCaseKeys(frontmatter);
  const parsedFrontmatter = frontmatterSchema.safeParse(lowerCaseFrontmatter);

  if (!parsedFrontmatter.success) {
    throw new PageParseError('The page has no title in its frontmatter');
  }

  const title = decodeEntities(parsedFrontmatter.data.title);

  return { title, body: text.slice(frontmatterBlock.length) };
};
