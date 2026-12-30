import { AnswerListItem } from './AnswerListItem';
import type { ListBlock } from './types';

export const AnswerList = ({ block }: { block: ListBlock }) => {
  const items = block.items.map((parts, i) => <AnswerListItem key={i} parts={parts} />);

  if (block.kind === 'number') {
    return (
      <ol start={block.start} className="list-decimal space-y-1 pl-6">
        {items}
      </ol>
    );
  }

  return <ul className="list-disc space-y-1 pl-6">{items}</ul>;
};
