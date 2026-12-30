// What a run saves after every paid call, one JSON object on each line, so a stopped run goes on and pays nothing twice.
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { z } from 'zod';

import { verdictSchema } from './judge-answer';

const tokensSchema = { inputTokens: z.number().nullable(), outputTokens: z.number().nullable() };

/** As components.schemas.AskUsage in contract/openapi.yaml. */
export const modelUsageSchema = z.object({
  provider: z.string(),
  model: z.string(),
  promptVersion: z.string(),
  ...tokensSchema
});

const shownPartSchema = z.object({
  url: z.string(),
  headingPath: z.string(),
  content: z.string(),
  score: z.number()
});

export const answerRecordSchema = z.object({
  id: z.string(),
  text: z.string(),
  isCovered: z.boolean(),
  isCutOff: z.boolean(),
  /** Null when the threshold refused the question, so the model was not called. */
  usage: modelUsageSchema.nullable(),
  costUsd: z.number().nullable(),
  /** Null when there was no text: a refusal. */
  firstTextMs: z.number().nullable(),
  totalMs: z.number(),
  /** The parts the model saw. */
  parts: z.array(shownPartSchema)
});

export const verdictRecordSchema = z.object({
  id: z.string(),
  verdict: verdictSchema,
  usage: z.object(tokensSchema),
  costUsd: z.number().nullable()
});

export type AnswerRecord = z.infer<typeof answerRecordSchema>;

export type VerdictRecord = z.infer<typeof verdictRecordSchema>;

type ReadOptions<RunRecord> = {
  filePath: string;
  schema: z.ZodType<RunRecord>;
};

type AppendOptions = {
  filePath: string;
  record: AnswerRecord | VerdictRecord;
};

const readFileIfExists = async (filePath: string) => {
  try {
    return await readFile(filePath, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return '';
    }

    throw error;
  }
};

/** Empty when the run has not started yet. */
export const readRecords = async <RunRecord>({ filePath, schema }: ReadOptions<RunRecord>) => {
  const fileText = await readFileIfExists(filePath);
  const lines = fileText.split('\n').filter((line) => line !== '');
  const rawRecords = lines.map((line): unknown => JSON.parse(line));

  return rawRecords.map((rawRecord) => schema.parse(rawRecord));
};

export const appendRecord = async ({ filePath, record }: AppendOptions) => {
  const directory = path.dirname(filePath);
  const line = `${JSON.stringify(record)}\n`;

  await mkdir(directory, { recursive: true });
  await appendFile(filePath, line);
};
