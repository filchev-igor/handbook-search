// `node --test docker/check-image-contents.js`: the built production images hold only our code and its packages, no secrets, no
// texts of the handbook and no data of the evals. The CI runs it before it pushes them, because a public image cannot be taken
// back. BACKEND=node or BACKEND=laravel checks only the images of that backend; without it all four.
//
// HANDBOOK_TEXTS_FILE: a file with pieces of the real handbook, one in a line, to look for them too. Only on a machine with the
// data (README.md, "What is in the images").
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { suite, test } from 'node:test';

import { unpackImage } from './image-layers.js';

const REGISTRY = 'ghcr.io/filchev-igor';
const TAG = process.env.IMAGE_TAG || 'local';
const MIN_FACT_LENGTH = 30;

// `root` are the folders we fill, `allowed` is everything that may be there, `packages` is what comes from a lockfile.
const IMAGES = [
  {
    name: 'handbook-search-web',
    backends: ['node', 'laravel'],
    root: /^(usr\/share\/nginx\/html|etc\/nginx\/(templates|backends))\//,
    allowed:
      /\/(html\/(index|50x)\.html|html\/assets\/[\w-]+\.(js|css|svg)|templates\/default\.conf\.template|backends\/[\w.-]+)$/
  },
  {
    name: 'handbook-search-flyway',
    backends: ['node', 'laravel'],
    root: /^flyway\/(sql\/|[^/]+\.sh$)/,
    allowed: /^flyway\/(sql\/(V\d+|afterMigrate)__\w+\.sql|run-flyway\.sh)$/
  },
  {
    name: 'handbook-search-api-node',
    backends: ['node'],
    root: /^repository\//,
    packages: /^repository\/(apps\/api-node\/)?node_modules\//,
    allowed: /^repository\/apps\/api-node\/(package\.json|dist\/server\.js(\.map)?)$/
  },
  {
    name: 'handbook-search-api-laravel',
    backends: ['laravel'],
    root: /^app\//,
    packages: /^app\/vendor\//,
    allowed:
      /^app\/((app|bootstrap|config|public|routes)\/[\w/-]+\.php|resources\/prompts\/[\w-]+\.txt|docker\/[\w.-]+\.(ini|conf)|artisan|composer\.(json|lock)|\.dockerignore|(bootstrap\/cache|storage\/logs)\/\.gitignore)$/
  }
];

// Nowhere in an image, also not in a layer that is covered by a later one.
const FORBIDDEN_NAME = /(^|\/)(\.env(\..*)?|\.git|evals|questions\.json|[^/]+\.dump|rootCA[^/]*)(\/|$)/;

const SECRETS = [
  { kind: 'a private key', pattern: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----(?:\s|\\n)+[A-Za-z0-9+/=]{40}/ },
  { kind: 'a key of Google', pattern: /AIza[\w-]{35}/ },
  { kind: 'a key of Anthropic', pattern: /sk-ant-[\w-]{20}/ },
  { kind: 'a token of GitHub', pattern: /gh[pousr]_\w{36}|github_pat_\w{50}/ }
];

// The environment and the build history: a build argument would stay there.
const SECRET_SETTING = /(?:PASSWORD|API_KEY|SECRET|TOKEN)=[^\s"$]/;

const readKnownTexts = async () => {
  const questionsText = await readFile('evals/questions.json', 'utf8');
  const { questions } = JSON.parse(questionsText);
  // The expected answers and not the questions: the page shows three of the questions as examples. A short fact such as
  // "10 minutes" could stand anywhere.
  const keyFacts = questions.flatMap((question) => question.keyFacts ?? []);
  const longFacts = keyFacts.filter((keyFact) => keyFact.length >= MIN_FACT_LENGTH);

  if (!process.env.HANDBOOK_TEXTS_FILE) {
    return longFacts;
  }

  const handbookText = await readFile(process.env.HANDBOOK_TEXTS_FILE, 'utf8');
  const handbookLines = handbookText.split('\n').filter((line) => line.trim() !== '');
  const hasLines = handbookLines.length > 0;

  assert.ok(hasLines, 'HANDBOOK_TEXTS_FILE is empty');

  return [...longFacts, ...handbookLines];
};

/** Names the file and the kind of the secret, never its value: the log of the CI is public. */
const findSecrets = async (files) => {
  const findings = [];

  for (const { location, path } of files) {
    const content = await readFile(location, 'latin1');
    const found = SECRETS.filter(({ pattern }) => pattern.test(content));

    findings.push(...found.map(({ kind }) => `${path}: ${kind}`));
  }

  return findings;
};

const findKnownTexts = async (files, knownTexts) => {
  const findings = [];

  for (const { location, path } of files) {
    const content = await readFile(location, 'utf8');
    const found = knownTexts.filter((text) => content.includes(text));

    findings.push(...found.map((text) => `${path}: ${text}`));
  }

  return findings;
};

const checkImage = async ({ image, knownTexts, testContext }) => {
  const imageAddress = `${REGISTRY}/${image.name}:${TAG}`;
  const { files, settings, remove } = await unpackImage(imageAddress);

  testContext.after(remove);

  const ownFiles = files.filter(({ path }) => image.root.test(path) && !image.packages?.test(path));
  const unexpected = ownFiles.filter(({ path }) => !image.allowed.test(path)).map(({ path }) => path);
  const forbidden = files.filter(({ path }) => FORBIDDEN_NAME.test(path)).map(({ path }) => path);
  const secrets = await findSecrets(files);
  const texts = await findKnownTexts(ownFiles, knownTexts);
  const hasOwnFiles = ownFiles.length > 0;
  const hasSecretSetting = SECRET_SETTING.test(settings);
  const counts = `${String(files.length)} files in all layers, ${String(ownFiles.length)} of ours`;
  const summary = `${image.name}: ${counts}, ${String(knownTexts.length)} known texts`;

  assert.ok(hasOwnFiles, 'none of our files was found, so this run shows nothing');
  assert.deepEqual(unexpected, [], 'files that are not in the list of allowed ones');
  assert.deepEqual(forbidden, [], 'files that must never be in an image');
  assert.deepEqual(secrets, [], 'secrets');
  assert.deepEqual(texts, [], 'texts of the handbook or of the evals');
  assert.ok(!hasSecretSetting, 'a password or a key in the environment or in the build history');

  testContext.diagnostic(summary);
};

const backend = process.env.BACKEND;
const checkedImages = IMAGES.filter(({ backends }) => !backend || backends.includes(backend));
const knownTexts = await readKnownTexts();

const hasImages = checkedImages.length > 0;

assert.ok(hasImages, 'BACKEND must be node or laravel, or not set');

// At the same time: most of the work is unpacking, and the image of Flyway alone takes longer than the others together.
suite('the images hold only our code and its packages', { concurrency: checkedImages.length }, () => {
  for (const image of checkedImages) {
    test(image.name, (testContext) => checkImage({ image, knownTexts, testContext }));
  }
});
