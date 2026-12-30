import {
  compareAnswers,
  countInventedAnswers,
  MAX_INVENTED_GAIN,
  MIN_CORRECT_GAIN
} from '@/services/evals/scores/compare-answers';
import type { AnswerRow } from '@/services/evals/scores/measure-answers';
import { summarizeAnswers, summarizeCost, summarizeRefusals } from '@/services/evals/scores/summarize-answers';
import type { AnswerRunInfo } from '@/services/evals/types';
import { formatNumberedTable, formatShare } from '@/utils/format-markdown';
import { formatCount, formatSeconds, formatUsd } from '@/utils/format-numbers';

const METRIC_NAMES = [
  '**Correct answers**',
  'Correct answers in each run',
  'Key facts stated, average',
  'Refused by mistake',
  'Not correct: search',
  'Not correct: model',
  'Answers with a claim that is not in the parts',
  'Refused, close in topic',
  'Refused, far',
  'One answer, average',
  'First text, average',
  'Whole answer, average'
];

type VariantRuns = {
  /** Of the first run; the others differ only in the label. */
  info: AnswerRunInfo;
  runs: AnswerRow[][];
};

type ComparisonReportOptions = {
  base: VariantRuns;
  other: VariantRuns;
};

const formatVariantCells = ({ runs }: VariantRuns) => {
  const rows = runs.flat();
  const summary = summarizeAnswers(rows);
  const { close, far } = summarizeRefusals(rows);
  const cost = summarizeCost(rows);
  const closeRefusalCount = close.thresholdRefusalCount + close.modelRefusalCount;
  const farRefusalCount = far.thresholdRefusalCount + far.modelRefusalCount;
  const correctCounts = runs.map((runRows) => summarizeAnswers(runRows).correctCount);

  return [
    formatCount({ count: summary.correctCount, total: summary.coveredCount }),
    correctCounts.join(', '),
    formatShare(summary.meanFactShare),
    summary.wrongRefusalCount,
    summary.searchErrorCount,
    summary.modelErrorCount,
    countInventedAnswers(rows),
    formatCount({ count: closeRefusalCount, total: close.questionCount }),
    formatCount({ count: farRefusalCount, total: far.questionCount }),
    formatUsd(cost.meanAnswerCostUsd),
    formatSeconds(cost.meanFirstTextMs),
    formatSeconds(cost.meanTotalMs)
  ];
};

/** Two prompts, each with the same number of runs, and the rule that was fixed before them. */
export const formatComparisonReport = ({ base, other }: ComparisonReportOptions) => {
  const comparison = compareAnswers({ baseRuns: base.runs, otherRuns: other.runs });
  const baseCells = formatVariantCells(base);
  const otherCells = formatVariantCells(other);
  const baseName = base.info.answerPromptVersion;
  const otherName = other.info.answerPromptVersion;
  const winner = comparison.isOtherBetter ? otherName : baseName;
  const { correctGain, closeRefusalGain, inventedGain, differences } = comparison;

  return [
    `# Answer evals: ${baseName} and ${otherName}`,
    '',
    `${base.info.date}, database \`${base.info.database}\`, ${base.info.questionsVersion}, answers by \`${base.info.answerModel}\` with ${String(base.info.partLimit)} parts, judge \`${base.info.judgeModel}\` (\`${base.info.judgePromptVersion}\`). The numbers are the sum of ${String(base.runs.length)} runs of each prompt.`,
    '',
    ...formatNumberedTable({
      header: ['Metric', baseName, otherName],
      rows: METRIC_NAMES.map((name, i) => [name, baseCells[i] ?? '-', otherCells[i] ?? '-'])
    }),
    '',
    `The rule, fixed before the runs: ${otherName} only with at least ${String(MIN_CORRECT_GAIN)} more correct answers, no fewer refusals of the close questions and at most ${String(MAX_INVENTED_GAIN)} more answer with an invented claim. Here: ${String(correctGain)}, ${String(closeRefusalGain)} and ${String(inventedGain)}, so **${winner}**.`,
    '',
    `## Questions with another result: ${String(differences.length)}`,
    '',
    ...formatNumberedTable({
      header: ['Question', baseName, otherName],
      rows: differences.map((row) => [row.questionText, row.baseStatuses, row.otherStatuses])
    }),
    ''
  ].join('\n');
};
