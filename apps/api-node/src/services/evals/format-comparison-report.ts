import { formatNumberedTable, formatShare } from '@/utils/format-markdown';
import { formatCount, formatSeconds, formatUsd } from '@/utils/format-numbers';

import { compareAnswers, MIN_CORRECT_GAIN } from './compare-answers';
import type { AnswerRunInfo } from './format-answer-report';
import type { AnswerRow } from './measure-answers';
import { summarizeAnswers, summarizeCost, summarizeRefusals } from './summarize-answers';

const METRIC_NAMES = [
  '**Correct answers**',
  'Key facts stated, average',
  'Refused by mistake',
  'Not correct: search',
  'Not correct: model',
  'Answers without a claim that is not in the parts',
  'Refused, close in topic',
  'Refused, far',
  'One answer, average',
  'First text, average',
  'Whole answer, average'
];

type RunRows = {
  run: AnswerRunInfo;
  rows: AnswerRow[];
};

type ComparisonReportOptions = {
  base: RunRows;
  other: RunRows;
};

const formatVariantCells = ({ rows }: RunRows) => {
  const summary = summarizeAnswers(rows);
  const { close, far } = summarizeRefusals(rows);
  const cost = summarizeCost(rows);
  const closeRefusalCount = close.thresholdRefusalCount + close.modelRefusalCount;
  const farRefusalCount = far.thresholdRefusalCount + far.modelRefusalCount;

  return [
    formatCount({ count: summary.correctCount, total: summary.coveredCount }),
    formatShare(summary.meanFactShare),
    summary.wrongRefusalCount,
    summary.searchErrorCount,
    summary.modelErrorCount,
    formatCount({ count: summary.groundedCount, total: summary.answeredCount }),
    formatCount({ count: closeRefusalCount, total: close.questionCount }),
    formatCount({ count: farRefusalCount, total: far.questionCount }),
    formatUsd(cost.meanAnswerCostUsd),
    formatSeconds(cost.meanFirstTextMs),
    formatSeconds(cost.meanTotalMs)
  ];
};

/** Two runs that differ only in the number of parts, with the rule that was fixed before them. */
export const formatComparisonReport = ({ base, other }: ComparisonReportOptions) => {
  const comparison = compareAnswers({ baseRows: base.rows, otherRows: other.rows });
  const baseCells = formatVariantCells(base);
  const otherCells = formatVariantCells(other);
  const baseName = `${String(base.run.partLimit)} parts`;
  const otherName = `${String(other.run.partLimit)} parts`;
  const winner = comparison.isOtherBetter ? otherName : baseName;

  return [
    `# Answer evals: ${baseName} and ${otherName}`,
    '',
    `${base.run.date}, database \`${base.run.database}\`, ${base.run.questionsVersion}, answers by \`${base.run.answerModel}\` (\`${base.run.answerPromptVersion}\`), judge \`${base.run.judgeModel}\` (\`${base.run.judgePromptVersion}\`), run ${base.run.runLabel}.`,
    '',
    ...formatNumberedTable({
      header: ['Metric', baseName, otherName],
      rows: METRIC_NAMES.map((name, i) => [name, baseCells[i] ?? '-', otherCells[i] ?? '-'])
    }),
    '',
    `The rule, fixed before the runs: ${otherName} only with at least ${String(MIN_CORRECT_GAIN)} more correct answers and no fewer refusals of the close questions. Here: ${String(comparison.correctGain)} and ${String(comparison.closeRefusalGain)}, so **${winner}**.`,
    '',
    `## Questions with another result: ${String(comparison.differences.length)}`,
    '',
    ...formatNumberedTable({
      header: ['Question', baseName, otherName],
      rows: comparison.differences.map(({ baseRow, otherRow }) => [
        baseRow.questionText,
        baseRow.status,
        otherRow.status
      ])
    }),
    ''
  ].join('\n');
};
