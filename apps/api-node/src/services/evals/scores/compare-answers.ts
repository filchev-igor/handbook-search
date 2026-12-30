import type { AnswerRow } from './measure-answers';
import { summarizeAnswers, summarizeRefusals } from './summarize-answers';

// Fixed before the runs, for all runs of a variant together: two runs of 56 questions are 112 answers.
export const MIN_CORRECT_GAIN = 4;
export const MAX_INVENTED_GAIN = 1;

type ComparisonOptions = {
  /** The rows of every run of the variant. */
  baseRuns: AnswerRow[][];
  otherRuns: AnswerRow[][];
};

type StatusOptions = {
  runs: AnswerRow[][];
  id: string;
};

const countCloseRefusals = (rows: AnswerRow[]) => {
  const { close } = summarizeRefusals(rows);

  return close.thresholdRefusalCount + close.modelRefusalCount;
};

/** Answers with at least one claim that is not in the parts, also those to questions the handbook does not cover. */
export const countInventedAnswers = (rows: AnswerRow[]) => {
  return rows.filter((row) => row.unsupportedClaims.length > 0).length;
};

/** Sorted, because "correct, refused" and "refused, correct" are the same result of two runs. */
const listStatuses = ({ runs, id }: StatusOptions) => {
  const rows = runs.flat().filter((row) => row.id === id);
  const statuses = rows.map((row) => row.status);

  return statuses.toSorted((first, second) => first.localeCompare(second)).join(', ');
};

/** Whether the other variant is enough better than the base, and on which questions the two differ. */
export const compareAnswers = ({ baseRuns, otherRuns }: ComparisonOptions) => {
  const baseRows = baseRuns.flat();
  const otherRows = otherRuns.flat();
  const correctGain = summarizeAnswers(otherRows).correctCount - summarizeAnswers(baseRows).correctCount;
  const closeRefusalGain = countCloseRefusals(otherRows) - countCloseRefusals(baseRows);
  const inventedGain = countInventedAnswers(otherRows) - countInventedAnswers(baseRows);

  const [firstRun = []] = baseRuns;

  const createStatusRow = ({ id, questionText }: AnswerRow) => {
    const baseStatuses = listStatuses({ runs: baseRuns, id });
    const otherStatuses = listStatuses({ runs: otherRuns, id });

    return { id, questionText, baseStatuses, otherStatuses };
  };

  const statusRows = firstRun.map((row) => createStatusRow(row));

  return {
    correctGain,
    closeRefusalGain,
    inventedGain,
    isOtherBetter: correctGain >= MIN_CORRECT_GAIN && closeRefusalGain >= 0 && inventedGain <= MAX_INVENTED_GAIN,
    differences: statusRows.filter((row) => row.baseStatuses !== row.otherStatuses)
  };
};
