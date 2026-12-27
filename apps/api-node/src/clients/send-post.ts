type PostRequest = {
  url: string;
  headers?: Record<string, string> | undefined;
  body: unknown;
  signal: AbortSignal;
};

/** One POST with a JSON body; resolves when the headers of the answer arrive, its body is still to be read. */
export const sendPost = ({ url, headers, body, signal }: PostRequest) => {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    // A redirect would carry our headers, and the API key in them, to another address.
    redirect: 'error',
    signal
  });
};
