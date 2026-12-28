const PERCENT = 100;

type Cell = string | number;

type TableOptions = {
  header: Cell[];
  rows: Cell[][];
};

export const formatShare = (share: number) => {
  const percent = share * PERCENT;

  return `${percent.toFixed(1)}%`;
};

/** A line break or a "|" inside a text would end the cell. */
const formatCell = (cell: Cell) => {
  return String(cell)
    .trim()
    .replaceAll(/\s*\n\s*/g, ' ')
    .replaceAll('|', String.raw`\|`);
};

export const formatRow = (cells: Cell[]) => {
  const texts = cells.map((cell) => formatCell(cell));

  return `| ${texts.join(' | ')} |`;
};

/** The lines of a table with a number in front of every row. */
export const formatNumberedTable = ({ header, rows }: TableOptions) => {
  const separators = ['---', ...header.map(() => '---')];

  return [formatRow(['#', ...header]), formatRow(separators), ...rows.map((row, i) => formatRow([i + 1, ...row]))];
};
