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
  difficulty: 'easy' | 'hard' | null;
  /**
   * The place, from 1, where the answer is complete: of the first expected page, or of the last one when all are
   * required. Null when a page was not found or nothing is expected.
   */
  rank: number | null;
  isHitInBudget: boolean;
  topScore: number;
  /** The tokens of the first five parts. */
  tokens: number;
  questionText: string;
  expectedPages: string[];
  /** The pages of the first five parts, each once, the best first. */
  foundPages: string[];
};

export type SearchSummary = {
  coveredCount: number;
  hitRateAt1: number;
  hitRateAt3: number;
  /** The main number: /api/ask shows the model five parts. */
  hitRateAt5: number;
  hitRateAt10: number;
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

  const places = question.expectedPages.map((page) => parts.findIndex((part) => part.url === page) + 1);
  // findIndex gives -1 for a page that is not there, so its place is 0.
  const foundPlaces = places.filter((place) => place > 0);
  const requiredCount = question.isEveryPageRequired ? places.length : 1;

  if (foundPlaces.length < requiredCount) {
    return null;
  }

  return question.isEveryPageRequired ? Math.max(...foundPlaces) : Math.min(...foundPlaces);
};

export const measureQuestion = ({ question, parts }: QuestionSearch): SearchRow => {
  const rank = findRank({ question, parts });
  const budgetPartCount = countPartsInBudget(parts);
  const shownParts = parts.slice(0, PART_LIMIT);
  const foundPages = new Set(shownParts.map((part) => part.url));

  return {
    id: question.id,
    group: question.isCovered ? 'covered' : question.topic,
    difficulty: question.isCovered ? question.difficulty : null,
    rank,
    isHitInBudget: rank !== null && rank <= budgetPartCount,
    topScore: parts[0]?.score ?? 0,
    tokens: countTokens(shownParts),
    questionText: question.question,
    expectedPages: question.isCovered ? question.expectedPages : [],
    foundPages: [...foundPages]
  };
};

/** The covered questions whose page the model would not see. */
export const findMisses = (rows: SearchRow[]) => {
  return rows.filter(({ group, rank }) => group === 'covered' && (rank === null || rank > PART_LIMIT));
};

/** The numbers of the covered questions; the others have no expected page, so only their scores matter. */
export const summarizeSearch = (rows: SearchRow[]): SearchSummary => {
  const coveredRows = rows.filter((row) => row.group === 'covered');
  // 1 for the first place, 0.5 for the second, 0 when the page was not found.
  const reciprocalRanks = coveredRows.map(({ rank }) => (rank === null ? 0 : 1 / rank));

  const calculateHitRate = (partCount: number) => {
    return calculateShare(coveredRows.map(({ rank }) => rank !== null && rank <= partCount));
  };

  return {
    coveredCount: coveredRows.length,
    hitRateAt1: calculateHitRate(1),
    hitRateAt3: calculateHitRate(3),
    hitRateAt5: calculateHitRate(PART_LIMIT),
    hitRateAt10: calculateHitRate(10),
    budgetHitRate: calculateShare(coveredRows.map((row) => row.isHitInBudget)),
    meanReciprocalRank: calculateMean(reciprocalRanks),
    meanTokens: Math.round(calculateMean(coveredRows.map((row) => row.tokens)))
  };
};

/** Easy questions are nearly always found, so their number alone would hide a difference between two variants. */
export const summarizeByDifficulty = (rows: SearchRow[]) => {
  const easyRows = rows.filter((row) => row.difficulty === 'easy');
  const hardRows = rows.filter((row) => row.difficulty === 'hard');

  return { easy: summarizeSearch(easyRows), hard: summarizeSearch(hardRows), all: summarizeSearch(rows) };
};
