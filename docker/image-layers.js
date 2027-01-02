// Unpacks an image for check-image-contents.js: every layer on its own, because a file that a later layer deletes is still in
// the image and everybody who pulls it can read it.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';

// An empty file with this beginning says "deleted in this layer". Docker makes it, and nobody may read it.
const DELETED_MARK = '.wh.';

const runFile = promisify(execFile);

const listLayerFiles = async (folder) => {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const fileEntries = entries.filter((entry) => entry.isFile() && !entry.name.startsWith(DELETED_MARK));
  const locations = fileEntries.map((entry) => join(entry.parentPath, entry.name));

  return locations.map((location) => ({ location, path: relative(folder, location) }));
};

/** Gives the files of all layers (`path` is the one in the image) and the settings of the image with its build history. */
export const unpackImage = async (image) => {
  const prefix = join(tmpdir(), 'handbook-image-');
  const folder = await mkdtemp(prefix);
  const archive = join(folder, 'image.tar');

  const remove = async () => {
    await rm(folder, { recursive: true });
  };

  try {
    await runFile('docker', ['save', '--output', archive, image]);
    await runFile('tar', ['-xf', archive, '-C', folder]);
    await rm(archive);

    const manifestPath = join(folder, 'manifest.json');
    const manifestText = await readFile(manifestPath, 'utf8');
    const [manifest] = JSON.parse(manifestText);
    const settingsPath = join(folder, manifest.Config);
    const settings = await readFile(settingsPath, 'utf8');
    const files = [];

    for (const [i, layer] of manifest.Layers.entries()) {
      const layerArchive = join(folder, layer);
      const layerName = `layer-${String(i)}`;
      const layerFolder = join(folder, layerName);

      await mkdir(layerFolder);
      await runFile('tar', ['-xf', layerArchive, '-C', layerFolder]);

      const layerFiles = await listLayerFiles(layerFolder);

      files.push(...layerFiles);
    }

    return { files, settings, remove };
  } catch (error) {
    await remove();

    throw error;
  }
};
