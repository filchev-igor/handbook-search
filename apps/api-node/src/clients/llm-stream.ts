import type { z } from 'zod';

import type { LlmEvent } from '@/types/llm';

import { parseJson } from './post-json';
import { UpstreamError } from './upstream-error';

/** The same limit for every provider: an answer of a few paragraphs, with room for a little thinking. */
export const MAX_OUTPUT_TOKENS = 2_048;

type EventCheck<ProviderEvent> = {
  schema: z.ZodType<ProviderEvent>;
  rawEvent: string;
};

type StreamTranslation<ProviderEvent> = {
  rawEvents: AsyncIterable<string>;
  schema: z.ZodType<ProviderEvent>;
  /** Null for an event that carries nothing for us (a ping, the start of a block). Throws when it reports a failure. */
  translateEvent: (event: ProviderEvent) => LlmEvent | null;
};

const parseProviderEvent = <ProviderEvent>({ schema, rawEvent }: EventCheck<ProviderEvent>) => {
  const rawJson = parseJson(rawEvent);
  const parsed = schema.safeParse(rawJson);

  if (!parsed.success) {
    const [firstIssue] = parsed.error.issues;
    const place = firstIssue?.path.join('.') ?? '';
    const reason = firstIssue?.message ?? 'unknown';

    throw new UpstreamError({ message: `Unexpected event of the model at "${place}": ${reason}`, status: null });
  }

  return parsed.data;
};

/**
 * Turns the events of one provider into ours and checks that the answer has an end.
 * A connection can close quietly in the middle: without this check half an answer would look like a whole one.
 */
export const translateStream = async function* <ProviderEvent>({
  rawEvents,
  schema,
  translateEvent
}: StreamTranslation<ProviderEvent>): AsyncGenerator<LlmEvent, void> {
  for await (const rawEvent of rawEvents) {
    const providerEvent = parseProviderEvent({ schema, rawEvent });
    const llmEvent = translateEvent(providerEvent);

    if (llmEvent) {
      yield llmEvent;
    }

    if (llmEvent?.type === 'finish') {
      return;
    }
  }

  throw new UpstreamError({ message: 'The stream of the model ended before the answer did', status: null });
};
