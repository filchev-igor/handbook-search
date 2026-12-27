import { UpstreamError } from './upstream-error';

type GuardOptions = {
  /** How long one step of the call may take. */
  timeoutMs: number;
  /** The caller's own signal, for example when the client went away. */
  signal?: AbortSignal | undefined;
};

type GuardedStep<StepResult> = (requestSignal: AbortSignal) => Promise<StepResult>;

/**
 * Puts a time limit on the steps of one call to another service.
 * A plain call is one step. A stream is many (the headers, then every read), and each step gets the full limit again:
 * a long answer is fine, a silent service is not.
 */
export const createRequestGuard = ({ timeoutMs, signal }: GuardOptions) => {
  const timeoutController = new AbortController();
  const requestSignal = signal ? AbortSignal.any([signal, timeoutController.signal]) : timeoutController.signal;

  return async <StepResult>(runStep: GuardedStep<StepResult>) => {
    const timer = setTimeout(() => {
      timeoutController.abort();
    }, timeoutMs);

    try {
      return await runStep(requestSignal);
    } catch (error) {
      // The caller cancelled: that is not a failure of the other service.
      signal?.throwIfAborted();

      if (error instanceof UpstreamError) {
        throw error;
      }

      const message = timeoutController.signal.aborted
        ? 'The service did not answer in time'
        : 'The service cannot be reached or broke the connection';

      throw new UpstreamError({ message, status: null, cause: error });
    } finally {
      clearTimeout(timer);
    }
  };
};
