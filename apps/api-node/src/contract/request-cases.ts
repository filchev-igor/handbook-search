// The requests of the contract test. The expected status is written here, so a mistake both backends share is seen too.
import type { ApiRequest } from './read-answer';

const JSON_TYPE = 'application/json';
const TEXT_MAX_LENGTH = 500;
const TOPIC = 'on call ';
// One character for a person and for the contract, two units of UTF-16 for `length` in JavaScript, 4 bytes in UTF-8.
const EMOJI = '😀';
const ZERO_WIDTH_SPACE = '\u200B';
const HALF_OF_EMOJI = '\uD83D';

/** The two endpoints that take a text, with the name of its field. */
export const TEXT_ENDPOINTS = [
  { path: '/api/search', field: 'query' },
  { path: '/api/ask', field: 'question' }
];

type InvalidCase = ApiRequest & {
  name: string;
  status: 400 | 404 | 415;
};

type JsonPost = {
  path: string;
  body: string;
};

export const createJsonPost = ({ path, body }: JsonPost): ApiRequest => {
  return { method: 'POST', path, contentType: JSON_TYPE, body };
};

/** A text about "on call" with exactly this many characters, almost all of them emoji. */
const createEmojiText = (length: number) => {
  const emojiCount = length - TOPIC.length;

  return TOPIC + EMOJI.repeat(emojiCount);
};

const LONGEST_TEXT = createEmojiText(TEXT_MAX_LENGTH);
const TOO_LONG_TEXT = `${LONGEST_TEXT}${EMOJI}`;

export const ACCEPTED_TEXTS = [
  { name: 'of 500 characters with emoji', text: LONGEST_TEXT },
  { name: 'wrapped in zero-width spaces', text: `${ZERO_WIDTH_SPACE}Who is on call?${ZERO_WIDTH_SPACE}` },
  {
    name: 'of 500 characters inside spaces of both kinds',
    text: ` ${ZERO_WIDTH_SPACE}${LONGEST_TEXT}${ZERO_WIDTH_SPACE} `
  }
];

const REFUSED_TEXTS = [
  { name: 'of 501 characters with emoji', text: TOO_LONG_TEXT },
  { name: 'made only of zero-width spaces', text: ZERO_WIDTH_SPACE.repeat(3) },
  { name: 'made only of spaces', text: '   ' },
  { name: 'that is empty', text: '' },
  { name: 'with half of an emoji', text: `on call ${HALF_OF_EMOJI}` },
  { name: 'that is a number', text: 5 },
  { name: 'that is null', text: null }
];

const createTextCases = ({ path, field }: (typeof TEXT_ENDPOINTS)[number]): InvalidCase[] => {
  const textCases = REFUSED_TEXTS.map(({ name, text }) => {
    return { name: `${path}: a text ${name}`, body: JSON.stringify({ [field]: text }) };
  });
  const bodyCases = [
    ...textCases,
    { name: `${path}: no text`, body: '{}' },
    { name: `${path}: an unknown field`, body: JSON.stringify({ [field]: 'on call', model: 'other' }) },
    { name: `${path}: broken JSON`, body: `{"${field}":` },
    { name: `${path}: a list instead of an object`, body: '["on call"]' },
    { name: `${path}: null instead of an object`, body: 'null' },
    { name: `${path}: an empty body`, body: '' }
  ];
  const validBody = JSON.stringify({ [field]: 'on call' });

  return [
    ...bodyCases.map(({ name, body }): InvalidCase => ({ name, status: 400, ...createJsonPost({ path, body }) })),
    { name: `${path}: plain text`, status: 415, method: 'POST', path, contentType: 'text/plain', body: validBody },
    { name: `${path}: GET`, status: 404, method: 'GET', path }
  ];
};

const REFUSED_LIMITS = ['0', '21', '2.5', '"5"', 'null', 'true'];

const createLimitCase = (limit: string): InvalidCase => {
  const request = createJsonPost({ path: '/api/search', body: `{"query":"on call","limit":${limit}}` });

  return { name: `/api/search: the limit ${limit}`, status: 400, ...request };
};

export const INVALID_CASES: InvalidCase[] = [
  ...TEXT_ENDPOINTS.flatMap((endpoint) => createTextCases(endpoint)),
  ...REFUSED_LIMITS.map((limit) => createLimitCase(limit)),
  { name: 'an unknown route', status: 404, method: 'GET', path: '/api/unknown' }
];
