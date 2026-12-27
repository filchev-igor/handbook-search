const MESSAGE_END = '\n\n';
const NAME_PREFIX = 'event: ';
const CONTENT_PREFIX = 'data: ';

export type ServerSentMessage = {
  name: string;
  content: string;
};

type SplitText = {
  messages: ServerSentMessage[];
  /** The start of a message whose end has not arrived yet. */
  rest: string;
};

const parseMessage = (block: string): ServerSentMessage => {
  const lines = block.split('\n');
  const nameLine = lines.find((line) => line.startsWith(NAME_PREFIX));
  const contentLine = lines.find((line) => line.startsWith(CONTENT_PREFIX));

  return {
    name: nameLine?.slice(NAME_PREFIX.length) ?? '',
    content: contentLine?.slice(CONTENT_PREFIX.length) ?? ''
  };
};

/**
 * Takes the whole messages out of the received text (the format is in contract/openapi.yaml).
 * The network cuts a stream anywhere, so the last piece may be half a message: it is given back as `rest`.
 */
export const splitServerSentEvents = (text: string): SplitText => {
  const blocks = text.split(MESSAGE_END);
  const rest = blocks.at(-1) ?? '';
  const messages = blocks.slice(0, -1).map(parseMessage);

  return { messages, rest };
};
