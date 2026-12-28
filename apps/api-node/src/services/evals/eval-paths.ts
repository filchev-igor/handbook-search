import { fileURLToPath } from 'node:url';

// `evals/` is shared by both backends, so it lies in the root of the repository, five folders above this one. Counted
// from this file and not from process.cwd(), which depends on the folder where the command was typed.
const EVALS_DIRECTORY = new URL('../../../../../evals/', import.meta.url);
const questionsUrl = new URL('questions.json', EVALS_DIRECTORY);
const reportsUrl = new URL('reports/', EVALS_DIRECTORY);

export const QUESTIONS_FILE = fileURLToPath(questionsUrl);
export const REPORTS_DIRECTORY = fileURLToPath(reportsUrl);
