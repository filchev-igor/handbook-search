<?php

declare(strict_types=1);

namespace App\Services;

use App\Data\AnswerText;
use App\Data\AskDone;
use App\Data\CachedAnswer;
use App\Exceptions\SearchUnavailableException;
use App\Services\Answer\AnswerCache;
use Generator;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The same questions get the stored answer for a while, without a call of the embedder and of the model.
 * A broken cache costs a call of the model, never the answer.
 */
final readonly class CachedAskService
{
    /** @param AnswerCache|null $cache null when the cache is off */
    public function __construct(
        private AskService $askService,
        private ?AnswerCache $cache,
    ) {}

    /**
     * The same events as AskService gives.
     *
     * @return Generator<int, AnswerText|AskDone|null>
     *
     * @throws SearchUnavailableException
     */
    public function ask(string $question): Generator
    {
        if ($this->cache === null) {
            return $this->askService->ask($question);
        }

        $storedAnswer = $this->findAnswer($this->cache, $question);

        if ($storedAnswer !== null) {
            return $this->streamStoredAnswer($storedAnswer);
        }

        // Called here and not inside the generator: a failed search must be known before the stream starts.
        $events = $this->askService->ask($question);

        return $this->streamAndSave($this->cache, $question, $events);
    }

    /** @return Generator<int, AnswerText|AskDone> */
    private function streamStoredAnswer(CachedAnswer $answer): Generator
    {
        if ($answer->text !== '') {
            yield new AnswerText($answer->text);
        }

        yield new AskDone(
            isCovered: $answer->isCovered,
            isCutOff: false,
            sources: $answer->sources,
            topScore: null,
            usage: null,
            isCached: true,
        );
    }

    /**
     * Saved before the last event is given: after it the reader drops the generator, and nothing below would run.
     * A failure or a client who left ends the loop earlier, so only a finished answer is stored.
     *
     * @param  Generator<int, AnswerText|AskDone|null>  $events
     * @return Generator<int, AnswerText|AskDone|null>
     */
    private function streamAndSave(AnswerCache $cache, string $question, Generator $events): Generator
    {
        $text = '';

        foreach ($events as $event) {
            if ($event instanceof AnswerText) {
                $text .= $event->text;
            }

            if ($event instanceof AskDone && ! $event->isCutOff) {
                $this->saveAnswer($cache, $question, new CachedAnswer($text, $event->isCovered, $event->sources));
            }

            yield $event;
        }
    }

    private function findAnswer(AnswerCache $cache, string $question): ?CachedAnswer
    {
        try {
            return $cache->find($question);
        } catch (Throwable $exception) {
            $this->logFailure('answer cache not read', $exception);

            return null;
        }
    }

    private function saveAnswer(AnswerCache $cache, string $question, CachedAnswer $answer): void
    {
        try {
            $cache->save($question, $answer);
        } catch (Throwable $exception) {
            $this->logFailure('answer cache not written', $exception);
        }
    }

    /** Only the code (42P01 of PostgreSQL): the message of a database error repeats the values, here the text of an answer. */
    private function logFailure(string $message, Throwable $exception): void
    {
        $code = (string) $exception->getCode();

        // 0 is the code of an exception that has none.
        Log::warning($message, ['errorCode' => $code === '0' ? $exception::class : $code]);
    }
}
