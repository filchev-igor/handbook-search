import { randomUUID } from 'node:crypto';

// The same form as in contract/openapi.yaml. The id goes into the log and back to the client, so a line break, a quote or
// a very long text is refused.
const REQUEST_ID_PATTERN = /^[0-9A-Za-z-]{1,64}$/;

/** The id that Nginx gave to the request, or a new one when there is none or it has another form. */
export const chooseRequestId = (receivedId: string | string[] | undefined) => {
  if (typeof receivedId === 'string' && REQUEST_ID_PATTERN.test(receivedId)) {
    return receivedId;
  }

  return randomUUID();
};
