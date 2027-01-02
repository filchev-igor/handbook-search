// The settings of a trial stack of compose.production.yml: ports, passwords and a certificate of its own and fake providers.
// Stronger than .env, so no key and no password of the real project gets into these containers, and nothing is paid.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { getCACertificates, setDefaultCACertificates } from 'node:tls';
import { promisify } from 'node:util';

const BACKENDS = {
  node: { service: 'api-node', webService: 'web-node' },
  laravel: { service: 'api-laravel', webService: 'web-laravel' }
};
// Not the default 0, so the check sees that the setting arrives.
const HSTS_MAX_AGE = '300';
const NGINX_USER_ID = '101';

// The same address and tag as in compose.production.yml.
export const IMAGE_PREFIX = 'ghcr.io/filchev-igor/handbook-search';
export const BUILT_TAG = process.env.IMAGE_TAG || 'local';

const SOURCE_PATH = 'check-production.md';

// The vector of the fake embedder for "on call": the second number is 1, the rest are 0.
export const INSERT_PAGE_SQL = `
  WITH page AS (
    INSERT INTO documents (source_path, url, title, content_hash)
    VALUES ('${SOURCE_PATH}', 'https://example.com/on-call', 'On-Call Guide', 'hash')
    RETURNING id
  )
  INSERT INTO chunks (document_id, position, heading_path, content, embedding, embedding_model)
  SELECT id, 0, 'On-Call Guide', 'The manager is on call.', ('[0,1' || repeat(',0', 766) || ']')::vector,
    'fake-embedding/768/heading-content-v1'
  FROM page;`;

const runFile = promisify(execFile);

const createPassword = () => {
  return randomBytes(32).toString('hex');
};

/**
 * Makes a certificate for one day in a closed temporary folder, and this process trusts it: a wrong certificate fails the
 * check, as it would in a browser.
 */
const createCertificate = async () => {
  const prefix = join(tmpdir(), 'handbook-smoke-');
  const folder = await mkdtemp(prefix);
  const certificateFile = join(folder, 'certificate.pem');
  const keyFile = join(folder, 'key.pem');
  const openSslArguments = ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes'];

  openSslArguments.push('-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1');
  openSslArguments.push('-keyout', keyFile, '-out', certificateFile);
  await runFile('openssl', openSslArguments);

  // openssl gives the key mode 600. As on a real machine, its owner is the user of Nginx; a container needs no sudo for that.
  const webImage = `${IMAGE_PREFIX}-web:${BUILT_TAG}`;
  const chownArguments = ['run', '--rm', '--network', 'none', '--user', '0', '--entrypoint', 'chown'];

  await runFile('docker', [...chownArguments, '--volume', `${folder}:/tls`, webImage, NGINX_USER_ID, '/tls/key.pem']);

  const certificate = await readFile(certificateFile, 'utf8');

  setDefaultCACertificates([...getCACertificates('default'), certificate]);

  return { folder, certificateFile, keyFile };
};

export const createSmokeSettings = async ({ backend, httpPort, httpsPort }) => {
  const services = BACKENDS[backend];

  assert.ok(services, 'BACKEND must be node or laravel');

  const readerPassword = createPassword();
  const { folder: certificateFolder, certificateFile, keyFile } = await createCertificate();

  const environment = {
    ...process.env,
    POSTGRES_DB: 'handbook_test',
    POSTGRES_USER: 'handbook',
    POSTGRES_PASSWORD: createPassword(),
    HANDBOOK_READER_PASSWORD: readerPassword,
    EMBEDDING_PROVIDER: 'fake',
    LLM_PROVIDER: 'fake',
    EMBEDDING_TEXT_FORMAT: 'heading-content',
    RELEVANCE_THRESHOLD: '0.65',
    ALLOWED_HOSTNAMES: 'localhost 127.0.0.1',
    GEMINI_API_KEY: '',
    ANTHROPIC_API_KEY: '',
    LOG_LEVEL: 'info',
    WEB_PORT: httpPort,
    HTTPS_PORT: httpsPort,
    HSTS_MAX_AGE,
    TLS_CERTIFICATE_FILE: certificateFile,
    TLS_KEY_FILE: keyFile
  };

  return { ...services, readerPassword, certificateFolder, environment, hstsMaxAge: HSTS_MAX_AGE };
};
