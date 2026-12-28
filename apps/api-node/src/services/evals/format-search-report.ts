import { findMisses, type SearchRow, type SearchSummary } from './measure-search';

const PERCENT = 100;
const SCORE_DECIMALS = 3;

export type SearchRunInfo = {
  date: string;
  backend: string;
  database: string;
  embeddingModel: string;
  chunkCount: number;
  questionsVersion: string;
};

type ReportOptions = {
  run: SearchRunInfo;
  summary: SearchSummary;
  rows: SearchRow[];
};

type ScoreRange = {
  rows: SearchRow[];
  group: SearchRow['group'];
};

const formatShare = (share: number) => {
  const percent = share * PERCENT;

  return `${percent.toFixed(1)}%`;
};

const formatRow = (cells: (string | number)[]) => {
  return `| ${cells.join(' | ')} |`;
};

/** "0.689 to 0.775": where the best scores of a group lie; it shows whether a threshold can separate the groups. */
const formatScoreRange = ({ rows, group }: ScoreRange) => {
  const scores = rows.filter((row) => row.group === group).map((row) => row.topScore);

  if (scores.length === 0) {
    return 'none';
  }

  const lowest = Math.min(...scores).toFixed(SCORE_DECIMALS);
  const highest = Math.max(...scores).toFixed(SCORE_DECIMALS);

  return `${lowest} to ${highest}`;
};

const formatQuestionRow = (row: SearchRow, index: number) => {
  const rank = row.group === 'covered' ? (row.rank ?? 'not found') : '-';

  return formatRow([index + 1, row.id, row.group, rank, row.topScore.toFixed(SCORE_DECIMALS), row.tokens]);
};

const formatMissRow = (row: SearchRow, index: number) => {
  const { questionText, expectedPages, foundPages, rank } = row;
  const place = rank ?? 'not in the first 20';

  return formatRow([index + 1, questionText, expectedPages.join('<br>'), place, foundPages.join('<br>')]);
};

/** A report in markdown, so GitHub shows it as a page. */
export const formatSearchReport = ({ run, summary, rows }: ReportOptions) => {
  const misses = findMisses(rows);

  const lines = [
    `# Search evals: ${run.database}`,
    '',
    formatRow(['#', 'Run', 'Value']),
    formatRow(['---', '---', '---']),
    formatRow([1, 'Date', run.date]),
    formatRow([2, 'Backend', run.backend]),
    formatRow([3, 'Embedding model and text format', `\`${run.embeddingModel}\``]),
    formatRow([4, 'Chunks', run.chunkCount]),
    formatRow([5, 'Questions', run.questionsVersion]),
    '',
    formatRow(['#', 'Metric', 'Value']),
    formatRow(['---', '---', '---']),
    formatRow([1, 'Covered questions', summary.coveredCount]),
    formatRow([2, 'Hit rate at 1', formatShare(summary.hitRateAt1)]),
    formatRow([3, 'Hit rate at 3', formatShare(summary.hitRateAt3)]),
    formatRow([4, '**Hit rate at 5**', formatShare(summary.hitRateAt5)]),
    formatRow([5, 'Hit rate at 10', formatShare(summary.hitRateAt10)]),
    formatRow([6, 'Hit rate within 2,000 tokens', formatShare(summary.budgetHitRate)]),
    formatRow([7, 'MRR (top 20)', summary.meanReciprocalRank.toFixed(SCORE_DECIMALS)]),
    formatRow([8, 'Tokens of the first 5 parts, average', summary.meanTokens]),
    formatRow([9, 'Best scores, covered questions', formatScoreRange({ rows, group: 'covered' })]),
    formatRow([10, 'Best scores, not covered, close in topic', formatScoreRange({ rows, group: 'close' })]),
    formatRow([11, 'Best scores, not covered, far', formatScoreRange({ rows, group: 'far' })]),
    '',
    `Misses at 5: ${String(misses.length)}`,
    '',
    formatRow(['#', 'Question', 'Expected page', 'Its place', 'Pages of the first 5 parts']),
    formatRow(['---', '---', '---', '---', '---']),
    ...misses.map((row, i) => formatMissRow(row, i)),
    '',
    formatRow(['#', 'Question', 'Group', 'Rank', 'Best score', 'Tokens of 5 parts']),
    formatRow(['---', '---', '---', '---', '---', '---']),
    ...rows.map((row, i) => formatQuestionRow(row, i)),
    ''
  ];

  return lines.join('\n');
};
