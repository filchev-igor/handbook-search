type ExampleQuestionProps = {
  question: string;
  onPick: (question: string) => void;
};

export const ExampleQuestion = ({ question, onPick }: ExampleQuestionProps) => {
  const handleQuestionPick = () => {
    onPick(question);
  };

  return (
    <li>
      <button
        type="button"
        className="group flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 py-3 text-left"
        onClick={handleQuestionPick}
      >
        {question}
        <svg
          aria-hidden="true"
          className="size-4 shrink-0 text-muted transition-transform duration-300 group-hover:translate-x-0.75"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M2 8h11M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </li>
  );
};
