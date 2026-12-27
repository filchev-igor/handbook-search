// The shapes of contract/openapi.yaml that the page reads. Unknown fields are dropped, not refused: a newer API may add some.
import { z } from 'zod';

const askSourceSchema = z.object({
  title: z.string(),
  // The page puts it into a link, so `javascript:` and other schemes are refused.
  url: z.url({ protocol: /^https?$/ })
});

export const askTokenSchema = z.object({ text: z.string() });

export const askDoneSchema = z.object({
  isCovered: z.boolean(),
  isCutOff: z.boolean(),
  sources: z.array(askSourceSchema)
});

export const errorBodySchema = z.object({
  status: z.number(),
  code: z.string(),
  message: z.string().min(1)
});

export type AskSource = z.infer<typeof askSourceSchema>;

export type AskTokenEvent = z.infer<typeof askTokenSchema> & { type: 'token' };

export type AskDoneEvent = z.infer<typeof askDoneSchema> & { type: 'done' };

export type AskEvent = AskTokenEvent | AskDoneEvent;
