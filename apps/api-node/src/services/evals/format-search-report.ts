import { findMisses, type SearchRow, type SearchSummary, summarizeByDifficulty } from './measure-search';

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
  rows: SearchRow[];
};

type MetricName = Exclude<keyof SearchSummary, 'coveredCount' | 'meanReciprocalRank' | 'meanTokens'>;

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

  return formatRow([
    index + 1,
    row.id,
    row.difficulty ?? row.group,
    rank,
    row.topScore.toFixed(SCORE_DECIMALS),
    row.tokens
  ]);
};

const formatMissRow = (row: SearchRow, index: number) => {
  const { questionText, expectedPages, foundPages, rank } = row;
  const place = rank ?? 'not in the first 20';

  return formatRow([index + 1, questionText, expectedPages.join('<br>'), place, foundPages.join('<br>')]);
};

/** A report in markdown, so GitHub shows it as a page. */
export const formatSearchReport = ({ run, rows }: ReportOptions) => {
  const misses = findMisses(rows);
  const { easy, hard, all } = summarizeByDifficulty(rows);
  const summaries = [easy, hard, all];

  const formatShares = (metric: MetricName) => {
    return summaries.map((summary) => formatShare(summary[metric]));
  };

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
    formatRow(['#', 'Metric', 'Easy', 'Hard', 'All']),
    formatRow(['---', '---', '---', '---', '---']),
    formatRow([1, 'Covered questions', ...summaries.map((summary) => summary.coveredCount)]),
    formatRow([2, 'Hit rate at 1', ...formatShares('hitRateAt1')]),
    formatRow([3, 'Hit rate at 3', ...formatShares('hitRateAt3')]),
    formatRow([4, '**Hit rate at 5**', ...formatShares('hitRateAt5')]),
    formatRow([5, 'Hit rate at 10', ...formatShares('hitRateAt10')]),
    formatRow([6, 'Hit rate within 2,000 tokens', ...formatShares('budgetHitRate')]),
    formatRow([7, 'MRR (top 20)', ...summaries.map((item) => item.meanReciprocalRank.toFixed(SCORE_DECIMALS))]),
    formatRow([8, 'Tokens of the first 5 parts, average', ...summaries.map((summary) => summary.meanTokens)]),
    '',
    'A question whose answer is on two pages is a hit only when both are found; its place is that of the last one.',
    '',
    formatRow(['#', 'Group', 'Best scores']),
    formatRow(['---', '---', '---']),
    formatRow([1, 'Covered questions', formatScoreRange({ rows, group: 'covered' })]),
    formatRow([2, 'Not covered, close in topic', formatScoreRange({ rows, group: 'close' })]),
    formatRow([3, 'Not covered, far', formatScoreRange({ rows, group: 'far' })]),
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
