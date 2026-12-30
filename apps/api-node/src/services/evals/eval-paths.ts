import path from 'node:path';

import { findRepositoryRoot } from './find-repository-root';

// `evals/` is shared by both backends, so it lies in the root of the repository. Looked for from this file and not from
// process.cwd(), which depends on the folder where the command was typed.
const repositoryRoot = findRepositoryRoot(import.meta.dirname);

export const QUESTIONS_FILE = path.join(repositoryRoot, 'evals/questions.json');
export const REPORTS_DIRECTORY = path.join(repositoryRoot, 'evals/reports');
/** Saved answers and verdicts; not in git, because they hold the text of the handbook. */
export const RUNS_DIRECTORY = path.join(repositoryRoot, 'evals/runs');
