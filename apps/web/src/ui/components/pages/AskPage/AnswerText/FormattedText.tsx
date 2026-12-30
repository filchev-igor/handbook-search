import { FormattedPart } from './FormattedPart';
import type { TextPart } from './types';

export const FormattedText = ({ parts }: { parts: TextPart[] }) => {
  return (
    <>
      {parts.map((part, i) => (
        <FormattedPart key={i} part={part} />
      ))}
    </>
  );
};
