import { EXAMPLE_QUESTIONS } from './constants';
import { ExampleQuestion } from './ExampleQuestion';

export const ExampleQuestions = ({ onPick }: { onPick: (question: string) => void }) => {
  return (
    <section className="mt-6" aria-labelledby="examples-title">
      <h2 id="examples-title" className="font-semibold">
        Try asking
      </h2>
      <ul className="mt-2 divide-y divide-border">
        {EXAMPLE_QUESTIONS.map((question) => (
          <ExampleQuestion key={question} question={question} onPick={onPick} />
        ))}
      </ul>
    </section>
  );
};
