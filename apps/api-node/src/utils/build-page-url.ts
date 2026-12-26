const HANDBOOK_ORIGIN = 'https://handbook.gitlab.com';
// `_index.md` (a section) and `index.md` (a page with its own folder) are both served at the folder's address.
const INDEX_FILE_PATTERN = /(^|\/)_?index\.md$/;

/**
 * Builds the public address of a page from its path inside the `content` folder:
 * `handbook/support/_index.md` → `https://handbook.gitlab.com/handbook/support/`.
 * Hugo, which builds the site, writes addresses in lower case with a slash at the end.
 */
export const buildPageUrl = (sourcePath: string) => {
  const pagePath = sourcePath
    .replace(INDEX_FILE_PATTERN, '$1')
    .replace(/\.md$/, '/')
    .toLowerCase()
    .replaceAll(' ', '-');

  return new URL(pagePath, `${HANDBOOK_ORIGIN}/`).href;
};
