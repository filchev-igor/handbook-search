const NAMED_IMPORT_PATTERN = /^import\s*\{([^}]*)\}\s*from\s*(["'][^"']+["']);?[ \t]*$/gm;

const isIdentifierUsed = (source: string, identifier: string) => {
  const escapedIdentifier = identifier.replaceAll('$', String.raw`\$`);
  const patternSource = String.raw`(?<![\w$.])${escapedIdentifier}(?![\w$])`;
  const usagePattern = new RegExp(patternSource);

  return usagePattern.test(source);
};

const readLocalName = (specifier: string) => {
  return specifier.split(/\s+as\s+/).at(-1) ?? specifier;
};

/**
 * Removes named imports that the rest of the file never uses.
 * drizzle-kit pull writes imports such as `sql` even when no table needs them,
 * and strict TypeScript (noUnusedLocals) refuses such a file.
 */
export const stripUnusedImports = (source: string) => {
  const sourceWithoutImports = source.replaceAll(NAMED_IMPORT_PATTERN, '');
  let cleanedSource = source;

  const isSpecifierUsed = (specifier: string) => {
    const localName = readLocalName(specifier);

    return isIdentifierUsed(sourceWithoutImports, localName);
  };

  for (const [importLine, specifierList = '', modulePath = ''] of source.matchAll(NAMED_IMPORT_PATTERN)) {
    const specifiers = specifierList
      .split(',')
      .map((specifier) => specifier.trim())
      .filter((specifier) => specifier.length > 0);
    // Sorted, because drizzle-kit lists them in the order of the tables, which differs between databases.
    const usedSpecifiers = specifiers.filter((specifier) => isSpecifierUsed(specifier)).toSorted();
    const hasUsedSpecifiers = usedSpecifiers.length > 0;
    let replacementLine = '';

    if (hasUsedSpecifiers) {
      replacementLine = `import { ${usedSpecifiers.join(', ')} } from ${modulePath};`;
    }

    cleanedSource = cleanedSource.replace(importLine, replacementLine);
  }

  return cleanedSource;
};

/** A file with no export is a script for TypeScript and cannot be imported; `export {}` makes it a module. */
export const ensureModule = (source: string) => {
  const hasExport = /^export\s/m.test(source);

  if (hasExport) {
    return source;
  }

  return `${source}\nexport {};\n`;
};
