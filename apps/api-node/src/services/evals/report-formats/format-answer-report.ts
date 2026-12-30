import type { AnswerRow } from '@/services/evals/scores/measure-answers';
import { summarizeCost, summarizeRefusals } from '@/services/evals/scores/summarize-answers';
import type { AnswerRunInfo } from '@/services/evals/types';
import { formatNumberedTable } from '@/utils/format-markdown';
import { formatSeconds, formatUsd } from '@/utils/format-numbers';

import {
  formatAnswerMetrics,
  formatClaimRows,
  formatErrorCells,
  formatQuestionCells,
  formatRefusalCells,
  formatRunRows
} from './format-answer-cells';

type ReportOptions = {
  run: AnswerRunInfo;
  rows: AnswerRow[];
};

/** A report in markdown, so GitHub shows it as a page. */
export const formatAnswerReport = ({ run, rows }: ReportOptions) => {
  const { close, far } = summarizeRefusals(rows);
  const cost = summarizeCost(rows);
  const errorRows = rows.filter((row) => row.errorSource !== null);
  const answeredRows = rows.filter((row) => row.status === 'answered');
  const claimRows = formatClaimRows(rows);

  return [
    `# Answer evals: ${run.database}, ${String(run.partLimit)} parts`,
    '',
    ...formatNumberedTable({ header: ['Run', 'Value'], rows: formatRunRows(run) }),
    '',
    ...formatNumberedTable({ header: ['Covered questions', 'Easy', 'Hard', 'All'], rows: formatAnswerMetrics(rows) }),
    '',
    'The judge compares an answer with the key facts and, apart from that, with the parts the model saw. A question that needs two pages counts as "page among the parts" only when both are there. The page can be there without the right part of it.',
    '',
    ...formatNumberedTable({
      header: ['Questions the handbook does not answer', 'Refused', 'By the threshold', 'By the model', 'Answered'],
      rows: [
        ['Close in topic', ...formatRefusalCells(close)],
        ['Far', ...formatRefusalCells(far)]
      ]
    }),
    '',
    ...formatNumberedTable({
      header: ['Cost and time', 'Value'],
      rows: [
        ['One answer, average', formatUsd(cost.meanAnswerCostUsd)],
        ['All answers', formatUsd(cost.totalAnswerCostUsd)],
        ['The judge', formatUsd(cost.totalJudgeCostUsd)],
        ['First text, average', formatSeconds(cost.meanFirstTextMs)],
        ['Whole answer, average', formatSeconds(cost.meanTotalMs)]
      ]
    }),
    '',
    `## Covered questions without a correct answer: ${String(errorRows.length)}`,
    '',
    ...formatNumberedTable({
      header: ['Question', 'Group', 'Result', 'Error of', 'Missing facts', 'Contradictions', 'Answer'],
      rows: errorRows.map((row) => formatErrorCells(row))
    }),
    '',
    `## Answered, though the handbook does not cover it: ${String(answeredRows.length)}`,
    '',
    ...formatNumberedTable({
      header: ['Question', 'Group', 'Answer'],
      rows: answeredRows.map((row) => [row.questionText, row.group, row.answerText])
    }),
    '',
    `## Claims that are not in the parts: ${String(claimRows.length)}`,
    '',
    ...formatNumberedTable({ header: ['Question', 'Group', 'Claim', 'Reason'], rows: claimRows }),
    '',
    '## Every question',
    '',
    ...formatNumberedTable({
      header: ['Question', 'Group', 'Result', 'Key facts', 'Claims not in the parts', 'Cut off', 'Time'],
      rows: rows.map((row) => formatQuestionCells(row))
    }),
    ''
  ].join('\n');
};
