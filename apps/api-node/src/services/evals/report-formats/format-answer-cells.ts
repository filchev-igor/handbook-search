// The rows of the tables in the report of an answer run.
import type { AnswerRow } from '@/services/evals/scores/measure-answers';
import {
  type AnswerSummary,
  type RefusalSummary,
  summarizeAnswersByDifficulty
} from '@/services/evals/scores/summarize-answers';
import type { AnswerRunInfo } from '@/services/evals/types';
import { formatShare } from '@/utils/format-markdown';
import { formatCount, formatSeconds } from '@/utils/format-numbers';

export const formatRunRows = (run: AnswerRunInfo) => {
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

export const formatAnswerMetrics = (rows: AnswerRow[]) => {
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

export const formatRefusalCells = (summary: RefusalSummary) => {
  const { questionCount, thresholdRefusalCount, modelRefusalCount, answeredCount } = summary;
  const refusalCount = thresholdRefusalCount + modelRefusalCount;

  return [
    formatCount({ count: refusalCount, total: questionCount }),
    thresholdRefusalCount,
    modelRefusalCount,
    answeredCount
  ];
};

export const formatErrorCells = (row: AnswerRow) => {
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

export const formatClaimRows = (rows: AnswerRow[]) => {
  return rows.flatMap((row) => row.unsupportedClaims.map(({ claim, reason }) => [row.id, row.group, claim, reason]));
};

export const formatQuestionCells = (row: AnswerRow) => {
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
