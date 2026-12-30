import { FormattedText } from './FormattedText';
import type { TextPart } from './types';

export const AnswerListItem = ({ parts }: { parts: TextPart[] }) => {
  return (
    <li>
      <FormattedText parts={parts} />
    </li>
  );
};
