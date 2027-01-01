import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

import type { BackupFile } from '@/types/backup';

// The format of `sha256sum`, so the files can also be checked without this project: `sha256sum -c SHA256SUMS`.
export const CHECKSUMS_FILE = 'SHA256SUMS';
const LINE_PATTERN = /^([0-9a-f]{64}) {2}([\w.-]+)$/;

const hashFile = async (filePath: string) => {
  const hash = createHash('sha256');
  const fileStream = createReadStream(filePath);

  await pipeline(fileStream, hash);

  return hash.digest('hex');
};

const describeFiles = async (directory: string) => {
  const names = await readdir(directory);
  const files: BackupFile[] = [];

  for (const name of names.toSorted()) {
    const filePath = path.join(directory, name);
    const sha256 = await hashFile(filePath);

    files.push({ name, filePath, sha256 });
  }

  return files;
};

/** Writes the sums of all files of a folder next to them and describes the files, the one with the sums too. */
export const writeChecksums = async (directory: string) => {
  const files = await describeFiles(directory);
  const lines = files.map(({ name, sha256 }) => `${sha256}  ${name}\n`);
  const checksumsPath = path.join(directory, CHECKSUMS_FILE);
  const checksums = lines.join('');

  await writeFile(checksumsPath, checksums);

  return describeFiles(directory);
};

/** Throws on a missing, a changed or an unreadable entry; gives the names of the checked files. */
export const verifyChecksums = async (directory: string) => {
  const checksumsPath = path.join(directory, CHECKSUMS_FILE);
  const checksums = await readFile(checksumsPath, 'utf8');
  const lines = checksums.split('\n').filter(Boolean);
  const checkedNames: string[] = [];

  for (const line of lines) {
    const [, expectedHash, name] = LINE_PATTERN.exec(line) ?? [];

    if (expectedHash === undefined || name === undefined) {
      throw new Error('SHA256SUMS of the backup has a line that cannot be read');
    }

    const filePath = path.join(directory, name);
    const actualHash = await hashFile(filePath);

    if (actualHash !== expectedHash) {
      const message = `${name} is not the file that was saved: its SHA-256 is different`;

      throw new Error(message);
    }

    checkedNames.push(name);
  }

  return checkedNames;
};
