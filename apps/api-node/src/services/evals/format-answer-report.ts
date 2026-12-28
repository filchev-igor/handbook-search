import { formatNumberedTable, formatShare } from '@/utils/format-markdown';
import { formatCount, formatSeconds, formatUsd } from '@/utils/format-numbers';

import type { AnswerRow } from './measure-answers';
import {
  type AnswerSummary,
  type RefusalSummary,
  summarizeAnswersByDifficulty,
  summarizeCost,
  summarizeRefusals
} from './summarize-answers';

export type AnswerRunInfo = {
  date: string;
  backend: string;
  database: string;
  questionsVersion: string;
  answerModel: string;
  answerPromptVersion: string;
  judgeModel: string;
  judgePromptVersion: string;
  partLimit: number;
  relevanceThreshold: number;
  runLabel: string;
};

type ReportOptions = {
  run: AnswerRunInfo;
  rows: AnswerRow[];
};

const formatRunRows = (run: AnswerRunInfo) => {
  return [
    ['Date', run.date],
    ['Backend', run.backend],
    ['Database', run.database],
    ['Questions', run.questionsVersion],
    ['Answers', `\`${run.answerModel}\`, prompt \`${run.answerPromptVersion}\``],
    ['Judge', `\`${run.judgeModel}\`, prompt \`${run.judgePromptVersion}\``],
    ['Parts for the model, at most', run.partLimit],
    ['Relevance threshold', run.relevanceThreshold],
    ['Run', run.runLabel]
  ];
};

const formatAnswerMetrics = (rows: AnswerRow[]) => {
  const { easy, hard, all } = summarizeAnswersByDifficulty(rows);
  const summaries = [easy, hard, all];

  const formatCovered = (name: keyof AnswerSummary) => {
    return summaries.map((summary) => formatCount({ count: summary[name], total: summary.coveredCount }));
  };

  const groundedCells = summaries.map(({ groundedCount, answeredCount }) => {
    return formatCount({ count: groundedCount, total: answeredCount });
  });

  return [
    ['**Correct: every key fact, no contradiction**', ...formatCovered('correctCount')],
    ['Key facts stated, average', ...summaries.map((summary) => formatShare(summary.meanFactShare))],
    ['Refused by mistake', ...formatCovered('wrongRefusalCount')],
    ['Not correct, the page was not among the parts (search)', ...formatCovered('searchErrorCount')],
    ['Not correct, the page was among the parts (model)', ...formatCovered('modelErrorCount')],
    ['Answers without a claim that is not in the parts', ...groundedCells]
  ];
};

const formatRefusalCells = (summary: RefusalSummary) => {
  const { questionCount, thresholdRefusalCount, modelRefusalCount, answeredCount } = summary;
  const refusalCount = thresholdRefusalCount + modelRefusalCount;

  return [
    formatCount({ count: refusalCount, total: questionCount }),
    thresholdRefusalCount,
    modelRefusalCount,
    answeredCount
  ];
};

const formatErrorCells = (row: AnswerRow) => {
  const missingFacts = row.missingFacts.map(({ fact, reason }) => `${fact} (${reason})`);
  const contradictions = row.contradictions.map(({ claim, reason }) => `${claim} (${reason})`);
  const result = row.status === 'refused' ? `refused by the ${row.refusedBy ?? 'model'}` : 'incomplete or wrong';

  return [
    row.id,
    row.difficulty ?? row.group,
    result,
    row.errorSource ?? '-',
    missingFacts.join('<br>') || '-',
    contradictions.join('<br>') || '-',
    row.answerText || '-'
  ];
};

const formatClaimRows = (rows: AnswerRow[]) => {
  return rows.flatMap((row) => row.unsupportedClaims.map(({ claim, reason }) => [row.id, row.group, claim, reason]));
};

const formatQuestionCells = (row: AnswerRow) => {
  return [
    row.id,
    row.difficulty ?? row.group,
    row.status,
    row.factShare === null ? '-' : formatShare(row.factShare),
    row.unsupportedClaims.length,
    row.isCutOff ? 'yes' : 'no',
    formatSeconds(row.totalMs)
  ];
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
