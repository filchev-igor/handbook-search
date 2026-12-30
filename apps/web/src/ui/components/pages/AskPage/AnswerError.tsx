import { LinkButton } from '@/ui/components/shared/LinkButton';

type AnswerErrorProps = {
  message: string;
  onRetry: () => void;
};

export const AnswerError = ({ message, onRetry }: AnswerErrorProps) => {
  return (
    <div role="alert" className="space-y-2 text-error">
      <p>{message} Your question is kept.</p>
      <LinkButton label="Retry" onClick={onRetry} />
    </div>
  );
};
