import { AppearingText } from './AppearingText';
import type { TextPart } from './types';

export const FormattedPart = ({ part }: { part: TextPart }) => {
  if (part.isBold) {
    return (
      <strong>
        <AppearingText text={part.text} />
      </strong>
    );
  }

  return <AppearingText text={part.text} />;
};
