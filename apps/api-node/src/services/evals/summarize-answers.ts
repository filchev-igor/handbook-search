import { calculateMean } from '@/utils/calculate-mean';

import type { AnswerRow } from './measure-answers';

export type AnswerSummary = {
  coveredCount: number;
  correctCount: number;
  meanFactShare: number;
  wrongRefusalCount: number;
  searchErrorCount: number;
  modelErrorCount: number;
  /** Covered questions that got an answer; the grounded ones are counted among them. */
  answeredCount: number;
  groundedCount: number;
};

export type RefusalSummary = {
  questionCount: number;
  thresholdRefusalCount: number;
  modelRefusalCount: number;
  answeredCount: number;
};

/** The numbers of the covered questions. */
export const summarizeAnswers = (rows: AnswerRow[]): AnswerSummary => {
  const coveredRows = rows.filter((row) => row.group === 'covered');
  const answeredRows = coveredRows.filter((row) => row.status !== 'refused');

  return {
    coveredCount: coveredRows.length,
    correctCount: coveredRows.filter((row) => row.status === 'correct').length,
    meanFactShare: calculateMean(coveredRows.map((row) => row.factShare ?? 0)),
    wrongRefusalCount: coveredRows.length - answeredRows.length,
    searchErrorCount: coveredRows.filter((row) => row.errorSource === 'search').length,
    modelErrorCount: coveredRows.filter((row) => row.errorSource === 'model').length,
    answeredCount: answeredRows.length,
    groundedCount: answeredRows.filter((row) => row.unsupportedClaims.length === 0).length
  };
};

export const summarizeAnswersByDifficulty = (rows: AnswerRow[]) => {
  const easyRows = rows.filter((row) => row.difficulty === 'easy');
  const hardRows = rows.filter((row) => row.difficulty === 'hard');

  return { easy: summarizeAnswers(easyRows), hard: summarizeAnswers(hardRows), all: summarizeAnswers(rows) };
};

const summarizeGroup = (rows: AnswerRow[]): RefusalSummary => {
  return {
    questionCount: rows.length,
    thresholdRefusalCount: rows.filter((row) => row.refusedBy === 'threshold').length,
    modelRefusalCount: rows.filter((row) => row.refusedBy === 'model').length,
    answeredCount: rows.filter((row) => row.status === 'answered').length
  };
};

/** Close and far questions apart: the threshold can stop only the far ones (decision 66). */
export const summarizeRefusals = (rows: AnswerRow[]) => {
  const closeRows = rows.filter((row) => row.group === 'close');
  const farRows = rows.filter((row) => row.group === 'far');

  return { close: summarizeGroup(closeRows), far: summarizeGroup(farRows) };
};

export const summarizeCost = (rows: AnswerRow[]) => {
  // A question refused by the threshold costs no answer, so it would make an answer look cheaper.
  const modelRows = rows.filter((row) => row.refusedBy !== 'threshold');
  const firstTextTimes = rows.flatMap((row) => (row.firstTextMs === null ? [] : [row.firstTextMs]));

  return {
    meanAnswerCostUsd: calculateMean(modelRows.map((row) => row.costUsd)),
    totalAnswerCostUsd: rows.reduce((total, row) => total + row.costUsd, 0),
    totalJudgeCostUsd: rows.reduce((total, row) => total + row.judgeCostUsd, 0),
    meanFirstTextMs: calculateMean(firstTextTimes),
    meanTotalMs: calculateMean(modelRows.map((row) => row.totalMs))
  };
};
