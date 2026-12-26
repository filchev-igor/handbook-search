import path from 'node:path';

type PathCheck = {
  directory: string;
  targetPath: string;
};

/** True for the directory itself and everything below it; `/includes-old` is not inside `/includes`. */
export const isInsideDirectory = ({ directory, targetPath }: PathCheck) => {
  const relativePath = path.relative(directory, targetPath);
  const [firstPart] = relativePath.split(path.sep);

  return firstPart !== '..' && !path.isAbsolute(relativePath);
};
