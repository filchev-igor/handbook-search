import type { TextPart } from './types';

export const FormattedPart = ({ part }: { part: TextPart }) => {
  if (part.isBold) {
    return <strong>{part.text}</strong>;
  }

  return part.text;
};
