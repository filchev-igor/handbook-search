import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { type FileHandle, open } from 'node:fs/promises';
import { text } from 'node:stream/consumers';

// Far above the longest one, the upload of about 60 MB on a slow line.
const COMMAND_TIMEOUT_MS = 900_000;
const MAX_REASON_LENGTH = 1_000;

export type CommandOptions = {
  program: string;
  commandArguments: string[];
  /** The folder where it runs; without it the current one. */
  directory?: string;
  /** Given to the program as its input. */
  inputPath?: string;
  /** The output goes into this new file and not into the result. */
  outputPath?: string;
};

export type RunCommand = (options: CommandOptions) => Promise<string>;

const closeFiles = async (files: (FileHandle | null)[]) => {
  for (const file of files) {
    await file?.close();
  }
};

/**
 * Runs a program without a shell, so no value can become a command, and gives its output.
 * Files go straight to the program and never through the memory of Node.
 */
export const runCommand: RunCommand = async (options) => {
  const { program, commandArguments, directory, inputPath, outputPath } = options;
  const inputFile = inputPath === undefined ? null : await open(inputPath, 'r');
  // `wx`: an existing file is never overwritten.
  const outputFile = outputPath === undefined ? null : await open(outputPath, 'wx');

  try {
    const child = spawn(program, commandArguments, {
      cwd: directory,
      stdio: [inputFile?.fd ?? 'ignore', outputFile?.fd ?? 'pipe', 'pipe'],
      timeout: COMMAND_TIMEOUT_MS
    });
    const outputPromise = child.stdout ? text(child.stdout) : Promise.resolve('');
    const errorPromise = child.stderr ? text(child.stderr) : Promise.resolve('');
    const [output, errorText] = await Promise.all([outputPromise, errorPromise, once(child, 'close')]);

    // Null after the time limit: the program was stopped by a signal.
    if (child.exitCode !== 0) {
      const reason = errorText.trim().slice(-MAX_REASON_LENGTH);
      const message = `${program} ${commandArguments[0] ?? ''} failed: ${reason}`;

      throw new Error(message);
    }

    return output;
  } finally {
    await closeFiles([inputFile, outputFile]);
  }
};
