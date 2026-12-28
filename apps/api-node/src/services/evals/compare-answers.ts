import type { AnswerRow } from './measure-answers';
import { summarizeAnswers, summarizeRefusals } from './summarize-answers';

// Fixed before the first run: a difference of one or two questions of 56 can be chance.
export const MIN_CORRECT_GAIN = 3;

type ComparisonOptions = {
  baseRows: AnswerRow[];
  otherRows: AnswerRow[];
};

const countCloseRefusals = (rows: AnswerRow[]) => {
  const { close } = summarizeRefusals(rows);

  return close.thresholdRefusalCount + close.modelRefusalCount;
};

/** Whether the other variant is enough better than the base, and on which questions the two differ. */
export const compareAnswers = ({ baseRows, otherRows }: ComparisonOptions) => {
  const otherRowsById = new Map(otherRows.map((row) => [row.id, row]));
  const correctGain = summarizeAnswers(otherRows).correctCount - summarizeAnswers(baseRows).correctCount;
  const closeRefusalGain = countCloseRefusals(otherRows) - countCloseRefusals(baseRows);

  const findDifference = (baseRow: AnswerRow) => {
    const otherRow = otherRowsById.get(baseRow.id);

    return otherRow && otherRow.status !== baseRow.status ? [{ baseRow, otherRow }] : [];
  };

  return {
    correctGain,
    closeRefusalGain,
    isOtherBetter: correctGain >= MIN_CORRECT_GAIN && closeRefusalGain >= 0,
    differences: baseRows.flatMap((baseRow) => findDifference(baseRow))
  };
};
