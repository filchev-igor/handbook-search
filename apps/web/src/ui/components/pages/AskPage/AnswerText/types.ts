export type TextPart = {
  text: string;
  isBold: boolean;
};

export type TextBlock = {
  kind: 'text';
  parts: TextPart[];
};

export type ListBlock = {
  kind: 'bullet' | 'number';
  /** The number of the first item, so a list goes on after a paragraph in its middle. */
  start: number;
  items: TextPart[][];
};

export type AnswerBlock = TextBlock | ListBlock;
