import type { SearchResult } from '@/types/search';
import { estimateTokens } from '@/utils/estimate-tokens';

import type { EvalQuestion } from './question-set';

// What /api/ask gives to the model.
const PART_LIMIT = 5;
// The same amount of text for every chunk size: 5 parts of 800 tokens hold four times the text of 5 parts of 200, so
// hit rate at 5 alone prefers big chunks.
const TOKEN_BUDGET = 2_000;

export type FoundPart = Pick<SearchResult, 'url' | 'content' | 'score'>;

export type QuestionSearch = {
  question: EvalQuestion;
  /** The best part first; more than PART_LIMIT, so the report also shows a page that was missed by a little. */
  parts: FoundPart[];
};

export type SearchRow = {
  id: string;
  group: 'covered' | 'close' | 'far';
  /** The place of the first part of an expected page, from 1; null when it was not found or nothing is expected. */
  rank: number | null;
  isHit: boolean;
  isHitInBudget: boolean;
  topScore: number;
  /** The tokens of the first five parts. */
  tokens: number;
};

export type SearchSummary = {
  coveredCount: number;
  hitCount: number;
  hitRate: number;
  firstPlaceRate: number;
  budgetHitRate: number;
  meanReciprocalRank: number;
  meanTokens: number;
};

const calculateMean = (values: number[]) => {
  const total = values.reduce((sum, value) => sum + value, 0);

  return values.length === 0 ? 0 : total / values.length;
};

const calculateShare = (flags: boolean[]) => {
  const numbers = flags.map(Number);

  return calculateMean(numbers);
};

const countTokens = (parts: FoundPart[]) => {
  const characterCount = parts.reduce((total, part) => total + part.content.length, 0);

  return estimateTokens(characterCount);
};

/** How many of the first parts fit into the budget: with parts of 900 tokens and 2,000 in the budget, two. */
const countPartsInBudget = (parts: FoundPart[]) => {
  let partCount = 0;
  let tokenCount = 0;

  for (const part of parts) {
    tokenCount += countTokens([part]);

    if (tokenCount > TOKEN_BUDGET) {
      return partCount;
    }

    partCount += 1;
  }

  return partCount;
};

const findRank = ({ question, parts }: QuestionSearch) => {
  if (!question.isCovered) {
    return null;
  }

  const index = parts.findIndex((part) => question.expectedPages.includes(part.url));

  return index === -1 ? null : index + 1;
};

export const measureQuestion = ({ question, parts }: QuestionSearch): SearchRow => {
  const rank = findRank({ question, parts });
  const budgetPartCount = countPartsInBudget(parts);
  const shownParts = parts.slice(0, PART_LIMIT);

  return {
    id: question.id,
    group: question.isCovered ? 'covered' : question.topic,
    rank,
    isHit: rank !== null && rank <= PART_LIMIT,
    isHitInBudget: rank !== null && rank <= budgetPartCount,
    topScore: parts[0]?.score ?? 0,
    tokens: countTokens(shownParts)
  };
};

/** The numbers of the covered questions; the others have no expected page, so only their scores matter. */
export const summarizeSearch = (rows: SearchRow[]): SearchSummary => {
  const coveredRows = rows.filter((row) => row.group === 'covered');
  // 1 for the first place, 0.5 for the second, 0 when the page was not found.
  const reciprocalRanks = coveredRows.map(({ rank }) => (rank === null ? 0 : 1 / rank));

  return {
    coveredCount: coveredRows.length,
    hitCount: coveredRows.filter((row) => row.isHit).length,
    hitRate: calculateShare(coveredRows.map((row) => row.isHit)),
    firstPlaceRate: calculateShare(coveredRows.map((row) => row.rank === 1)),
    budgetHitRate: calculateShare(coveredRows.map((row) => row.isHitInBudget)),
    meanReciprocalRank: calculateMean(reciprocalRanks),
    meanTokens: Math.round(calculateMean(coveredRows.map((row) => row.tokens)))
  };
};
