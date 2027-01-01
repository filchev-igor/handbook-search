// `node --test db/check-reader-password.js`: the password of handbook_reader is set, and neither Flyway nor PostgreSQL
// prints it. Needs the running database of docker-compose.yml with handbook_test. At the end the role has no password.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { after, test } from 'node:test';
import { promisify } from 'node:util';

const DATABASE_URL = 'jdbc:postgresql://db:5432/handbook_test';
// The worst case for a secret: PostgreSQL logs every statement and its time. Only for the connection of the test.
const LOG_ALL_OPTIONS = '-c log_statement=all -c log_min_duration_statement=0';
// Every write is refused, so the change of the password fails.
const READ_ONLY_OPTIONS = '-c default_transaction_read_only=on';
const REFUSAL = /HANDBOOK_READER_PASSWORD may have only letters and digits/;

const runFile = promisify(execFile);

const createPassword = () => {
  return randomBytes(32).toString('hex');
};

/** Gives the exit code and everything that was printed, also when the command failed. */
const runCompose = async (commandArguments) => {
  try {
    const { stdout, stderr } = await runFile('docker', ['compose', ...commandArguments]);

    return { exitCode: 0, output: stdout + stderr };
  } catch (error) {
    return { exitCode: error.code, output: error.stdout + error.stderr };
  }
};

const migrate = ({ password, options = '', flags = [] }) => {
  const encodedOptions = encodeURIComponent(options);
  const url = `${DATABASE_URL}?options=${encodedOptions}`;
  const environment = ['-e', `HANDBOOK_READER_PASSWORD=${password}`, '-e', `FLYWAY_URL=${url}`];

  return runCompose(['run', '--rm', ...environment, 'flyway', ...flags, 'migrate']);
};

// Through the address `db`: inside the container PostgreSQL trusts 127.0.0.1 without a password.
const logIn = (password) => {
  const command = 'psql -h db -U handbook_reader -d handbook_test -At -c "SELECT current_user"';

  return runCompose(['exec', '-T', '-e', `PGPASSWORD=${password}`, 'db', 'sh', '-c', command]);
};

const readDatabaseLog = async () => {
  const { output } = await runCompose(['logs', '--no-color', '--since', '5m', 'db']);

  return output;
};

const checkLogin = async (password) => {
  const { exitCode, output } = await logIn(password);

  assert.equal(exitCode, 0, output);
  assert.match(output, /^handbook_reader$/m);
};

const removePassword = async () => {
  const command = 'psql -U "$POSTGRES_USER" -d handbook_test -c "ALTER ROLE handbook_reader PASSWORD NULL"';
  const { exitCode, output } = await runCompose(['exec', '-T', 'db', 'sh', '-c', command]);

  assert.equal(exitCode, 0, output);
};

const checkRefusedPassword = async (password) => {
  const { exitCode, output } = await migrate({ password });

  assert.notEqual(exitCode, 0);
  assert.match(output, REFUSAL);
  assert.doesNotMatch(output, /secret/);
  // Stopped before Flyway, so nothing reached the database.
  assert.doesNotMatch(output, /Flyway OSS/);
};

const checkRefusedPasswords = async () => {
  const passwords = ["secret'quote", 'secret space', 'secret$dollar', 'secret\nline', 'secretž'];

  await Promise.all(passwords.map(checkRefusedPassword));
};

const checkDebugMode = async () => {
  const password = createPassword();
  const { exitCode, output } = await migrate({ password, flags: ['-X'] });

  assert.notEqual(exitCode, 0);
  assert.match(output, /flyway -X would print HANDBOOK_READER_PASSWORD/);
  assert.equal(output.includes(password), false, 'the password is in the output of Flyway');
};

const checkPasswordKept = async () => {
  const password = createPassword();
  const changed = await migrate({ password });
  const unchanged = await migrate({ password: '' });
  const wrongLogin = await logIn(createPassword());

  assert.equal(changed.exitCode, 0, changed.output);
  assert.equal(unchanged.exitCode, 0, unchanged.output);
  await checkLogin(password);
  assert.match(wrongLogin.output, /password authentication failed/);
};

const checkFullLog = async () => {
  const password = createPassword();
  const { exitCode, output } = await migrate({ password, options: LOG_ALL_OPTIONS });
  const databaseLog = await readDatabaseLog();

  assert.equal(exitCode, 0);
  await checkLogin(password);
  // The log really had the statements of this run, or the next check would prove nothing.
  assert.match(databaseLog, /SET LOCAL log_statement = 'none'/);
  assert.equal(databaseLog.includes(password), false, 'the password is in the log of PostgreSQL');
  assert.equal(output.includes(password), false, 'the password is in the output of Flyway');
};

const checkFailedChange = async () => {
  const password = createPassword();
  const { exitCode, output } = await migrate({ password, options: READ_ONLY_OPTIONS });
  const databaseLog = await readDatabaseLog();

  assert.notEqual(exitCode, 0);
  // 25006: a write in a read-only transaction. Both have the error, so both were searched at the right place.
  assert.match(output, /The password of handbook_reader was not changed \(SQLSTATE 25006\)/);
  assert.match(databaseLog, /The password of handbook_reader was not changed \(SQLSTATE 25006\)/);
  assert.equal(databaseLog.includes(password), false, 'the password is in the log of PostgreSQL');
  assert.equal(output.includes(password), false, 'the password is in the output of Flyway');
};

after(removePassword);

test('a password with anything but letters and digits is refused before Flyway starts', checkRefusedPasswords);
test('the debug mode of Flyway is refused together with a password', checkDebugMode);
test('the role logs in with the password, and a run without one keeps it', checkPasswordKept);
test('the password is not printed when PostgreSQL logs every statement', checkFullLog);
test('the password is not printed when its change fails', checkFailedChange);
