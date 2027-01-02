<?php

declare(strict_types=1);

namespace App\Services;

use App\Data\RefusedAnswer;
use App\Exceptions\UpstreamException;
use Generator;
use GuzzleHttp\Handler\CurlMultiHandler;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use Illuminate\Support\Str;
use Psr\Http\Message\ResponseInterface;
use RuntimeException;
use Throwable;

/**
 * POST requests whose answer is read while it arrives.
 * An ordinary call of `Http` returns only when the whole answer is there. Here curl works in steps (CurlMultiHandler): a
 * step waits for new bytes, but not longer than POLL_INTERVAL_MS, so the caller gets control also while the service is silent.
 */
final class ProviderStreamClient
{
    private const int POLL_INTERVAL_MS = 100;

    private const int MAX_ATTEMPTS = 4;

    private const int FIRST_RETRY_DELAY_MS = 1_000;

    private const int BACKOFF_FACTOR = 2;

    private const int MS_PER_SECOND = 1_000;

    private const int NS_PER_SECOND = 1_000_000_000;

    private const int ERROR_TEXT_MAX_LENGTH = 300;

    /** @param string $transportSharing a mode of GuzzleHttp\TransportSharing: are connections kept for the next calls */
    public function __construct(private readonly string $transportSharing) {}

    /**
     * Gives the parts of the answer, and null when nothing has arrived for a moment.
     * Repeats (429 and 5xx) only before the first part: later the reader already has a piece of the answer.
     * When the caller drops the generator, the connection is closed, so the service stops working for nobody.
     *
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $body
     * @param  float  $silenceTimeoutSeconds  the longest silence: before the first byte and between two parts
     * @return Generator<int, string|null>
     *
     * @throws UpstreamException
     */
    public function postForStream(string $url, array $headers, array $body, float $silenceTimeoutSeconds): Generator
    {
        for ($attempt = 1; $attempt <= self::MAX_ATTEMPTS; $attempt++) {
            $refusedAnswer = yield from $this->streamAttempt($url, $headers, $body, $silenceTimeoutSeconds);

            if ($refusedAnswer === null) {
                return;
            }

            if (! $refusedAnswer->isTemporary() || $attempt === self::MAX_ATTEMPTS) {
                $reason = Str::limit($refusedAnswer->body, self::ERROR_TEXT_MAX_LENGTH);

                throw new UpstreamException("The service answered {$refusedAnswer->status}: {$reason}");
            }

            yield from $this->pauseBeforeRetry($attempt);
        }
    }

    /**
     * One request. Returns null after a whole answer, or the refusal of the service.
     *
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $body
     * @return Generator<int, string|null, mixed, RefusedAnswer|null>
     */
    private function streamAttempt(string $url, array $headers, array $body, float $silenceTimeoutSeconds): Generator
    {
        $handler = new CurlMultiHandler([
            'select_timeout' => self::POLL_INTERVAL_MS / self::MS_PER_SECOND,
            'transport_sharing' => $this->transportSharing,
        ]);
        // curl writes the answer here, and we read what is new after every step.
        $buffer = $this->openBuffer();
        $readLength = 0;
        $status = null;
        $outcome = null;
        $lastPartAt = hrtime(true);

        try {
            Http::withHeaders($headers)
                ->setHandler($handler)
                // A redirect would carry our headers, and the API key in them, to another address.
                ->withoutRedirecting()
                // No limit for the whole answer: a long answer is fine, a silent service is not (see below).
                ->timeout(0)
                ->withOptions([
                    'sink' => $buffer,
                    'on_headers' => function (ResponseInterface $response) use (&$status): void {
                        $status = $response->getStatusCode();
                    },
                ])
                ->async()
                ->post($url, $body)
                ->buildPromise()
                ->then(
                    function (Response|Throwable $settled) use (&$outcome): void {
                        $outcome = $settled;
                    },
                    function (Throwable $failure) use (&$outcome): void {
                        $outcome = $failure;
                    },
                );

            while ($outcome === null) {
                $handler->tick();

                /** @var Response|Throwable|null $outcome set by the callbacks during the step */
                if ($outcome instanceof Response) {
                    $status = $outcome->status();
                }

                // Any 2xx. The body of a refusal is not a part of the answer.
                $isAccepted = $status !== null && intdiv($status, 100) === 2;
                $part = $isAccepted ? (string) stream_get_contents($buffer, offset: $readLength) : '';

                if ($part !== '') {
                    $readLength += strlen($part);
                    $lastPartAt = hrtime(true);

                    yield $part;

                    continue;
                }

                if (hrtime(true) - $lastPartAt > $silenceTimeoutSeconds * self::NS_PER_SECOND) {
                    throw new UpstreamException('The service did not answer in time');
                }

                yield null;
            }

            return $this->readOutcome($outcome);
        } finally {
            // Also runs when the caller stops reading in the middle: this closes the connection, a shared one too.
            $handler->close();
        }
    }

    private function readOutcome(Response|Throwable $outcome): ?RefusedAnswer
    {
        if ($outcome instanceof ConnectionException) {
            throw new UpstreamException('The service cannot be reached or broke the connection', previous: $outcome);
        }

        if ($outcome instanceof Throwable) {
            throw $outcome;
        }

        return $outcome->successful() ? null : new RefusedAnswer($outcome->status(), $outcome->body());
    }

    /**
     * Each pause is twice as long as the one before: 1 s, 2 s, 4 s. In short steps, so the caller keeps control.
     *
     * @return Generator<int, null>
     */
    private function pauseBeforeRetry(int $attempt): Generator
    {
        $delayMs = self::FIRST_RETRY_DELAY_MS * self::BACKOFF_FACTOR ** ($attempt - 1);

        for ($waitedMs = 0; $waitedMs < $delayMs; $waitedMs += self::POLL_INTERVAL_MS) {
            Sleep::for(self::POLL_INTERVAL_MS)->milliseconds();

            yield null;
        }
    }

    /** @return resource */
    private function openBuffer()
    {
        // In memory; PHP moves it to a file only above 2 MB.
        $buffer = fopen('php://temp', 'w+b');

        if ($buffer === false) {
            throw new RuntimeException('The buffer of the answer could not be opened');
        }

        return $buffer;
    }
}
