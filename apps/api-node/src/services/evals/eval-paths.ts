import { fileURLToPath } from 'node:url';

// `evals/` is shared by both backends, so it lies in the root of the repository, five folders above this one. Counted
// from this file and not from process.cwd(), which depends on the folder where the command was typed.
const EVALS_DIRECTORY = new URL('../../../../../evals/', import.meta.url);
const questionsUrl = new URL('questions.json', EVALS_DIRECTORY);
const reportsUrl = new URL('reports/', EVALS_DIRECTORY);
const runsUrl = new URL('runs/', EVALS_DIRECTORY);

export const QUESTIONS_FILE = fileURLToPath(questionsUrl);
export const REPORTS_DIRECTORY = fileURLToPath(reportsUrl);
/** Saved answers and verdicts; not in git, because they hold the text of the handbook. */
export const RUNS_DIRECTORY = fileURLToPath(runsUrl);
