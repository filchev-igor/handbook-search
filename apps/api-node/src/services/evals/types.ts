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
