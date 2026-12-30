import { type AnswerBlock, parseAnswer, type TextPart } from './utils';

// The keys below are places in the text: an answer only grows at its end, so a place always means the same block.

const renderParts = (parts: TextPart[]) => {
  return parts.map((part, i) => (part.isBold ? <strong key={i}>{part.text}</strong> : part.text));
};

const renderBlock = (block: AnswerBlock, position: number) => {
  if (block.kind === 'text') {
    return (
      <p key={position} className="whitespace-pre-wrap">
        {renderParts(block.parts)}
      </p>
    );
  }

  const items = block.items.map((parts, i) => <li key={i}>{renderParts(parts)}</li>);

  if (block.kind === 'number') {
    return (
      <ol key={position} start={block.start} className="list-decimal space-y-1 pl-6">
        {items}
      </ol>
    );
  }

  return (
    <ul key={position} className="list-disc space-y-1 pl-6">
      {items}
    </ul>
  );
};

/** Bold and lists become elements of React; the rest, HTML and links too, is shown as text and never run. */
export const AnswerText = ({ text }: { text: string }) => {
  const blocks = parseAnswer(text);

  return <div className="space-y-2">{blocks.map((block, i) => renderBlock(block, i))}</div>;
};
