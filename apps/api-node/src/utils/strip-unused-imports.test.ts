import { describe, expect, it } from 'vitest';

import { ensureModule, stripUnusedImports } from './strip-unused-imports';

const createSchemaFile = (body: string) => {
  return `import { pgTable, text } from "drizzle-orm/pg-core"\nimport { sql } from "drizzle-orm"\n\n${body}`;
};

describe('stripUnusedImports', () => {
  it('removes every import when the file declares nothing', () => {
    const cleanedSource = stripUnusedImports(createSchemaFile(''));

    expect(cleanedSource.trim()).toBe('');
  });

  it('keeps only the names the file uses', () => {
    const body = 'export const documents = pgTable("documents", { title: text() });\n';

    const cleanedSource = stripUnusedImports(createSchemaFile(body));

    expect(cleanedSource).toContain('import { pgTable, text } from "drizzle-orm/pg-core";');
    expect(cleanedSource).not.toContain('import { sql }');
    expect(cleanedSource).toContain(body);
  });

  it('does not count a property with the same name as a use', () => {
    const body = 'export const chunks = pgTable("chunks", {});\nconst options = { value: chunks.sql };\n';

    const cleanedSource = stripUnusedImports(createSchemaFile(body));

    expect(cleanedSource).not.toContain('import { sql }');
  });

  it('keeps an import used inside a template', () => {
    const body = 'export const chunks = pgTable("chunks", { createdAt: text().default(sql`now()`) });\n';

    const cleanedSource = stripUnusedImports(createSchemaFile(body));

    expect(cleanedSource).toContain('import { sql } from "drizzle-orm";');
  });

  it('checks the local name of a renamed import', () => {
    const source = 'import { relations as defineRelations } from "drizzle-orm/relations"\n\ndefineRelations();\n';

    const cleanedSource = stripUnusedImports(source);

    expect(cleanedSource).toContain('import { relations as defineRelations } from "drizzle-orm/relations";');
  });

  it('sorts the names, so the order of the tables does not change the file', () => {
    const source = 'import { documents, chunks } from "./schema"\n\nuse(documents, chunks);\n';

    const cleanedSource = stripUnusedImports(source);

    expect(cleanedSource).toContain('import { chunks, documents } from "./schema";');
  });

  it('removes an import with an empty list', () => {
    const source = 'import {  } from "./schema";\nexport const value = 1;\n';

    const cleanedSource = stripUnusedImports(source);

    expect(cleanedSource).not.toContain('import');
  });
});

describe('ensureModule', () => {
  it('adds an empty export to a file without exports', () => {
    const moduleSource = ensureModule('// generated\n');

    expect(moduleSource).toContain('export {};');
  });

  it('leaves a file that already exports something unchanged', () => {
    const source = 'export const documents = 1;\n';

    expect(ensureModule(source)).toBe(source);
  });
});
