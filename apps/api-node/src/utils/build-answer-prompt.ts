import type { SearchResult } from '@/types/search';

const OUR_TAGS = /<(?=\s*\/?\s*(?:source|question)\b)/gi;

type AnswerPromptOptions = {
  question: string;
  parts: SearchResult[];
};

/**
 * Text from outside must not close our tags: `</source>` inside a page would let the rest of it look like our own words.
 * Only these tags are changed, so code and HTML examples of the handbook stay as they are.
 */
const escapeTags = (text: string) => {
  return text.replaceAll(OUR_TAGS, '&lt;');
};

const formatPart = ({ headingPath, content }: SearchResult) => {
  return `<source>\n${escapeTags(headingPath)}\n\n${escapeTags(content)}\n</source>`;
};

/** The sources first and the question last: models follow better what stands at the end of a long prompt. */
export const buildAnswerPrompt = ({ question, parts }: AnswerPromptOptions) => {
  const sourceTexts = parts.map((part) => formatPart(part));
  const questionText = `<question>\n${escapeTags(question)}\n</question>`;

  return [...sourceTexts, questionText].join('\n\n');
};
