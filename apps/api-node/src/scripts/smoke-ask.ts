// `pnpm --filter ./apps/api-node smoke:ask "<question>" ["<question>" ...]`: real answers through the whole app, without
// a server. It uses the real database, embedder and model, so every question is one or two paid calls.
import { z } from 'zod';

import { assembleApp } from '@/assemble-app';
import { parseConfig } from '@/config';
import { readErrorReason } from '@/utils/read-error-reason';
import { readEventData, readLines } from '@/utils/read-lines';

const USAGE = 'Usage: pnpm --filter ./apps/api-node smoke:ask "<question>" ["<question>" ...]';
const HTTP_OK = 200;

const tokenSchema = z.object({ text: z.string() });

const doneSchema = z.object({
  isCovered: z.boolean(),
  isCutOff: z.boolean(),
  sources: z.array(z.object({ title: z.string(), url: z.string() }))
});

const errorSchema = z.object({ status: z.number(), code: z.string(), message: z.string() });
const eventSchema = z.union([tokenSchema, doneSchema, errorSchema]);

type StreamEvent = z.infer<typeof eventSchema>;

type AnswerRequest = {
  app: ReturnType<typeof assembleApp>;
  question: string;
};

const printEvent = (event: StreamEvent) => {
  if ('text' in event) {
    process.stdout.write(event.text);

    return;
  }

  if ('code' in event) {
    const message = `The stream ended with ${event.code}: ${event.message}`;

    throw new Error(message);
  }

  const { isCovered, isCutOff, sources } = event;

  console.log('\n');
  console.log({ isCovered, isCutOff });
  console.table(sources);
};

const printAnswer = async ({ app, question }: AnswerRequest) => {
  console.log('\n===', question, '\n');

  // `payloadAsStream` gives the pieces as they come; without it `inject` waits for the end of the answer.
  const response = await app.inject({ method: 'POST', url: '/api/ask', payload: { question }, payloadAsStream: true });
  const lines = readLines(response.stream());

  if (response.statusCode !== HTTP_OK) {
    const { value: errorBody } = await lines.next();
    const message = `The API answered ${String(response.statusCode)}: ${errorBody ?? 'no body'}`;

    throw new Error(message);
  }

  for await (const eventData of readEventData(lines)) {
    const rawEvent: unknown = JSON.parse(eventData);
    const event = eventSchema.parse(rawEvent);

    printEvent(event);
  }
};

const runSmokeAsk = async (questions: string[]) => {
  // The log level of the config: at `info` the line "answer done" shows the tokens, the price, the time and the best score.
  // Without the cache: this script checks the real model, not a stored answer.
  const app = assembleApp({ ...parseConfig(process.env), ANSWER_CACHE_TTL_SECONDS: 0 });

  try {
    for (const question of questions) {
      await printAnswer({ app, question });
    }
  } finally {
    await app.close();
  }
};

const questions = process.argv.slice(2);

if (questions.length === 0) {
  console.error(USAGE);
  process.exit(1);
}

try {
  await runSmokeAsk(questions);
} catch (error) {
  const reason = readErrorReason(error);

  console.error('Smoke ask failed:', reason);
  process.exit(1);
}
