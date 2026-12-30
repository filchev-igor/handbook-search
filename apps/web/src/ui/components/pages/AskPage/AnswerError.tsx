import { LinkButton } from '@/ui/components/shared/LinkButton';

export const AnswerError = ({ message, onRetry }: { message: string; onRetry: () => void }) => {
  return (
    <div role="alert" className="space-y-2 text-error">
      <p>{message} Your question is kept.</p>
      <LinkButton label="Retry" onClick={onRetry} />
    </div>
  );
};
