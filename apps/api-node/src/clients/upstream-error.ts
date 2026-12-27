type UpstreamErrorOptions = {
  message: string;
  /** The HTTP status of the answer; null when there was no usable answer (network, timeout, wrong shape). */
  status: number | null;
  cause?: unknown;
};

/** A call to another service failed. The message is for the log, never for the client. */
export class UpstreamError extends Error {
  override name = 'UpstreamError';

  readonly status: number | null;

  constructor({ message, status, cause }: UpstreamErrorOptions) {
    super(message, { cause });
    // eslint-disable-next-line no-restricted-syntax -- a constructor sets the fields of its own new object
    this.status = status;
  }
}
