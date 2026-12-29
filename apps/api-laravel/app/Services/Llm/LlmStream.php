<?php

declare(strict_types=1);

namespace App\Services\Llm;

use App\Data\AnswerText;
use App\Data\LlmFinish;
use App\Exceptions\UpstreamException;
use Closure;
use Generator;

/** The steps from the bytes of a provider to our events. Null ("nothing yet") goes through every step. */
final class LlmStream
{
    /** The same limit for every provider, as in api-node (llm-stream.ts). */
    public const int MAX_OUTPUT_TOKENS = 2_048;

    private const string SSE_DATA_FIELD = 'data:';

    /**
     * The network cuts the bytes anywhere, also in the middle of a letter; a line is given only when it is whole.
     *
     * @param  iterable<string|null>  $parts
     * @return Generator<int, string|null>
     */
    public static function readLines(iterable $parts): Generator
    {
        $unfinishedLine = '';

        foreach ($parts as $part) {
            if ($part === null) {
                yield null;

                continue;
            }

            $lines = explode("\n", $unfinishedLine.$part);
            $unfinishedLine = array_pop($lines);

            foreach ($lines as $line) {
                yield rtrim($line, "\r");
            }
        }

        if ($unfinishedLine !== '') {
            yield rtrim($unfinishedLine, "\r");
        }
    }

    /**
     * Server-Sent Events: an event is some lines `field: value` and ends with an empty line. Gives the data of every event.
     *
     * @param  iterable<string|null>  $lines
     * @return Generator<int, string|null>
     */
    public static function readEventData(iterable $lines): Generator
    {
        $dataLines = [];

        foreach ($lines as $line) {
            if ($line === null) {
                yield null;

                continue;
            }

            if (str_starts_with($line, self::SSE_DATA_FIELD)) {
                $value = substr($line, strlen(self::SSE_DATA_FIELD));
                // One space after the colon belongs to the format, not to the data.
                $dataLines[] = str_starts_with($value, ' ') ? substr($value, 1) : $value;
            }

            if ($line === '' && $dataLines !== []) {
                yield implode("\n", $dataLines);

                $dataLines = [];
            }
        }
    }

    /**
     * Turns the events of one provider into ours and checks that the answer has an end.
     * A connection can close quietly in the middle: without this check half an answer would look like a whole one.
     *
     * @param  iterable<string|null>  $rawEvents
     * @param  Closure(array<array-key, mixed>): (AnswerText|LlmFinish|null)  $translateEvent  throws when the event reports a failure
     * @return Generator<int, AnswerText|LlmFinish|null>
     */
    public static function translate(iterable $rawEvents, Closure $translateEvent): Generator
    {
        foreach ($rawEvents as $rawEvent) {
            $answerEvent = $rawEvent === null ? null : $translateEvent(self::parseEvent($rawEvent));

            yield $answerEvent;

            if ($answerEvent instanceof LlmFinish) {
                return;
            }
        }

        throw new UpstreamException('The stream of the model ended before the answer did');
    }

    /** Null when the provider did not count the tokens. */
    public static function readTokenCount(mixed $rawCount): ?int
    {
        return is_int($rawCount) ? $rawCount : null;
    }

    /** @return array<array-key, mixed> */
    private static function parseEvent(string $rawEvent): array
    {
        $event = json_decode($rawEvent, associative: true);

        if (! is_array($event)) {
            throw new UpstreamException('Unexpected event of the model: not a JSON object');
        }

        return $event;
    }
}
