import type { SearchResult } from '@/types/search';

const OUR_TAGS = /<(?=\s*\/?\s*(?:source|question|fact|answer)\b)/gi;

export type JudgePart = Pick<SearchResult, 'headingPath' | 'content'>;

type JudgePromptOptions = {
  question: string;
  answer: string;
  keyFacts: string[];
  parts: JudgePart[];
};

/** A page or an answer must not close our tags: the rest of it would look like our own words. */
const escapeTags = (text: string) => {
  return text.replaceAll(OUR_TAGS, '&lt;');
};

const formatPart = ({ headingPath, content }: JudgePart) => {
  return `<source>\n${escapeTags(headingPath)}\n\n${escapeTags(content)}\n</source>`;
};

const formatFact = (fact: string, index: number) => {
  const number = index + 1;

  return `<fact number="${number.toString()}">${escapeTags(fact)}</fact>`;
};

/** The parts are the ones the answering model saw, so a claim that is not in them was invented by it. */
export const buildJudgePrompt = ({ question, answer, keyFacts, parts }: JudgePromptOptions) => {
  const sourceTexts = parts.map((part) => formatPart(part));
  const factTexts = keyFacts.map((fact, i) => formatFact(fact, i));
  const questionText = `<question>\n${escapeTags(question)}\n</question>`;
  const answerText = `<answer>\n${escapeTags(answer)}\n</answer>`;

  return [...sourceTexts, questionText, ...factTexts, answerText].join('\n\n');
};
