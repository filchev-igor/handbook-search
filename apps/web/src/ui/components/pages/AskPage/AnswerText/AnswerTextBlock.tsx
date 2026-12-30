import { AnswerList } from './AnswerList';
import { FormattedText } from './FormattedText';
import type { AnswerBlock } from './types';

export const AnswerTextBlock = ({ block }: { block: AnswerBlock }) => {
  if (block.kind === 'text') {
    return (
      <p className="whitespace-pre-wrap">
        <FormattedText parts={block.parts} />
      </p>
    );
  }

  return <AnswerList block={block} />;
};
