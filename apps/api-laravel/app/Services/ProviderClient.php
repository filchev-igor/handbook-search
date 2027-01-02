<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\UpstreamException;
use GuzzleHttp\Handler\CurlHandler;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/** POST requests with JSON to a provider of models. */
final class ProviderClient
{
    private const int MAX_ATTEMPTS = 4;

    private const int FIRST_RETRY_DELAY_MS = 1_000;

    private const int BACKOFF_FACTOR = 2;

    private const int MS_PER_SECOND = 1_000;

    private const int ERROR_TEXT_MAX_LENGTH = 300;

    /** @param string $transportSharing a mode of GuzzleHttp\TransportSharing: are connections kept for the next calls */
    public function __construct(private readonly string $transportSharing) {}

    /**
     * Repeats only on 429 and 5xx, so use it only for calls that are safe to repeat. A network error is not repeated.
     *
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $body
     * @param  float  $timeoutSeconds  the limit of all attempts together, with the pauses between them
     * @return array<array-key, mixed>
     *
     * @throws UpstreamException
     */
    public function postJson(string $url, array $headers, array $body, float $timeoutSeconds): array
    {
        $deadlineMs = now()->getTimestampMs() + (int) ($timeoutSeconds * self::MS_PER_SECOND);
        $attempt = 0;
        $handler = new CurlHandler(['transport_sharing' => $this->transportSharing]);

        // Laravel asks this after every failed attempt; $request is the next one. A redirect comes without an exception.
        $prepareRetry = function (?Throwable $exception, PendingRequest $request) use ($deadlineMs, &$attempt): bool {
            $attempt++;

            $timeAfterPauseMs = $deadlineMs - now()->getTimestampMs() - $this->calculateDelayMs($attempt);

            if (! $this->isTemporaryFailure($exception) || $timeAfterPauseMs <= 0) {
                return false;
            }

            // The next attempt gets only the time that is left.
            $request->timeout($timeAfterPauseMs / self::MS_PER_SECOND);

            return true;
        };

        try {
            $response = Http::withHeaders($headers)
                ->setHandler($handler)
                // A redirect would carry our headers, and the API key in them, to another address.
                ->withoutRedirecting()
                ->timeout($timeoutSeconds)
                ->retry(self::MAX_ATTEMPTS, $this->calculateDelayMs(...), $prepareRetry, throw: false)
                ->post($url, $body);
        } catch (ConnectionException $exception) {
            throw new UpstreamException('The service cannot be reached or did not answer in time', previous: $exception);
        }

        if (! $response->successful()) {
            $reason = Str::limit($response->body(), self::ERROR_TEXT_MAX_LENGTH);

            throw new UpstreamException("The service answered {$response->status()}: {$reason}");
        }

        $answer = $response->json();

        if (! is_array($answer)) {
            throw new UpstreamException('The service answered with invalid JSON');
        }

        return $answer;
    }

    /** Each pause is twice as long as the one before: 1 s, 2 s, 4 s. */
    private function calculateDelayMs(int $attempt): int
    {
        return self::FIRST_RETRY_DELAY_MS * self::BACKOFF_FACTOR ** ($attempt - 1);
    }

    /** 429 (too many requests) and 5xx (the service is failing) may pass if we wait; another 4xx will not change. */
    private function isTemporaryFailure(?Throwable $exception): bool
    {
        if (! $exception instanceof RequestException) {
            return false;
        }

        $status = $exception->response->status();

        return $status === Response::HTTP_TOO_MANY_REQUESTS || $status >= Response::HTTP_INTERNAL_SERVER_ERROR;
    }
}
