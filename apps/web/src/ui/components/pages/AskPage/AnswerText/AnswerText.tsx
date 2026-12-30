import { AnswerTextBlock } from './AnswerTextBlock';
import { parseAnswer } from './utils';

/** Bold and lists become elements of React; the rest, HTML and links too, is shown as text and never run. */
export const AnswerText = ({ text }: { text: string }) => {
  const blocks = parseAnswer(text);

  // The keys are places in the text: an answer only grows at its end, so a place always means the same block.
  return (
    <div className="space-y-2">
      {blocks.map((block, i) => (
        <AnswerTextBlock key={i} block={block} />
      ))}
    </div>
  );
};
