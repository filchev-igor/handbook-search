import type { Verdict } from '@/services/evals/answers/judge-answer';
import type { AnswerRecord, VerdictRecord } from '@/services/evals/answers/run-records';
import type { EvalQuestion } from '@/services/evals/question-set';
import { findRank } from '@/services/evals/search/measure-search';

type Claim = Verdict['contradictions'][number];

type MissingFact = {
  fact: string;
  reason: string;
};

export type AnswerRow = {
  id: string;
  questionText: string;
  group: 'covered' | 'close' | 'far';
  difficulty: 'easy' | 'hard' | null;
  /**
   * A covered question is `correct` (every key fact, no contradiction), `incorrect` or `refused`; another one is
   * `refused`, as it should be, or `answered`.
   */
  status: 'correct' | 'incorrect' | 'refused' | 'answered';
  /** Which of the two checks said "not covered": the score of the parts or the model. */
  refusedBy: 'threshold' | 'model' | null;
  /** 0 for a refused covered question, null when there are no key facts. */
  factShare: number | null;
  missingFacts: MissingFact[];
  contradictions: Claim[];
  unsupportedClaims: Claim[];
  /**
   * For a covered question without a correct answer: `search` when an expected page was not among the parts, `model`
   * when it was.
   */
  errorSource: 'search' | 'model' | null;
  isCutOff: boolean;
  answerText: string;
  costUsd: number;
  judgeCostUsd: number;
  firstTextMs: number | null;
  totalMs: number;
};

type MeasureOptions = {
  question: EvalQuestion;
  answer: AnswerRecord;
  verdict: Verdict | null;
};

type RowsOptions = {
  questions: EvalQuestion[];
  answers: AnswerRecord[];
  verdicts: VerdictRecord[];
};

const findStatus = ({ question, answer, verdict }: MeasureOptions): AnswerRow['status'] => {
  if (!answer.isCovered) {
    return 'refused';
  }

  if (!question.isCovered) {
    return 'answered';
  }

  const hasEveryFact = verdict?.facts.every((fact) => fact.isPresent) ?? false;
  const hasContradiction = verdict !== null && verdict.contradictions.length > 0;

  return hasEveryFact && !hasContradiction ? 'correct' : 'incorrect';
};

const findRefusedBy = ({ isCovered, usage }: AnswerRecord): AnswerRow['refusedBy'] => {
  if (isCovered) {
    return null;
  }

  return usage ? 'model' : 'threshold';
};

const findMissingFacts = ({ question, verdict }: MeasureOptions): MissingFact[] => {
  if (!question.isCovered || !verdict) {
    return [];
  }

  const missingMarks = verdict.facts.filter((mark) => !mark.isPresent);

  // The judge numbers the facts from 1.
  return missingMarks.map(({ number, reason }) => ({ fact: question.keyFacts[number - 1] ?? '', reason }));
};

const findFactShare = ({ question, verdict }: MeasureOptions) => {
  if (!question.isCovered) {
    return null;
  }

  const presentCount = verdict?.facts.filter((fact) => fact.isPresent).length ?? 0;

  return presentCount / question.keyFacts.length;
};

const findErrorSource = (options: MeasureOptions): AnswerRow['errorSource'] => {
  const { question, answer } = options;
  const hasError = question.isCovered && findStatus(options) !== 'correct';

  if (!hasError) {
    return null;
  }

  return findRank({ question, parts: answer.parts }) === null ? 'search' : 'model';
};

export const measureAnswer = (options: MeasureOptions): Omit<AnswerRow, 'judgeCostUsd'> => {
  const { question, answer, verdict } = options;

  return {
    id: question.id,
    questionText: question.question,
    group: question.isCovered ? 'covered' : question.topic,
    difficulty: question.isCovered ? question.difficulty : null,
    status: findStatus(options),
    refusedBy: findRefusedBy(answer),
    factShare: findFactShare(options),
    missingFacts: findMissingFacts(options),
    contradictions: verdict?.contradictions ?? [],
    unsupportedClaims: verdict?.unsupportedClaims ?? [],
    errorSource: findErrorSource(options),
    isCutOff: answer.isCutOff,
    answerText: answer.text,
    costUsd: answer.costUsd ?? 0,
    firstTextMs: answer.firstTextMs,
    totalMs: answer.totalMs
  };
};

/** One row for each question; throws when a run is not complete, so a report never has silent gaps. */
export const measureAnswers = ({ questions, answers, verdicts }: RowsOptions) => {
  const answersById = new Map(answers.map((answer) => [answer.id, answer]));
  const verdictsById = new Map(verdicts.map((verdict) => [verdict.id, verdict]));

  const createRow = (question: EvalQuestion): AnswerRow => {
    const answer = answersById.get(question.id);
    const verdictRecord = verdictsById.get(question.id);

    if (!answer || (answer.isCovered && !verdictRecord)) {
      const message = `${question.id} has no saved ${answer ? 'verdict' : 'answer'}: finish the run first`;

      throw new Error(message);
    }

    const row = measureAnswer({ question, answer, verdict: verdictRecord?.verdict ?? null });

    return { ...row, judgeCostUsd: verdictRecord?.costUsd ?? 0 };
  };

  return questions.map((question) => createRow(question));
};
