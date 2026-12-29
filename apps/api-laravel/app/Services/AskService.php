<?php

declare(strict_types=1);

namespace App\Services;

use App\Contracts\LlmClient;
use App\Data\AnswerText;
use App\Data\AnswerUsage;
use App\Data\AskDone;
use App\Data\AskSource;
use App\Data\LlmFinish;
use App\Data\SearchResult;
use App\Enums\MarkerState;
use App\Exceptions\AnswerUnavailableException;
use App\Exceptions\SearchUnavailableException;
use App\Exceptions\UpstreamException;
use App\Services\Answer\AnswerPrompt;
use Generator;

final readonly class AskService
{
    private const int NS_PER_MS = 1_000_000;

    /**
     * @param  int  $partLimit  how many parts, at most, the model gets
     * @param  float  $relevanceThreshold  a part with a lower score is not shown to the model
     */
    public function __construct(
        private SearchService $searchService,
        private LlmClient $llm,
        private int $partLimit,
        private float $relevanceThreshold,
    ) {}

    /**
     * The search runs at once, so its failure is still a normal error response; the model is called when the stream is read.
     * The stream gives pieces of text and ends with one AskDone. Null means "nothing for the reader yet".
     *
     * @return Generator<int, AnswerText|AskDone|null>
     *
     * @throws SearchUnavailableException
     */
    public function ask(string $question): Generator
    {
        $results = $this->searchService->search($question, $this->partLimit);
        $topScore = $results === [] ? null : $results[0]->score;
        $parts = array_filter($results, fn (SearchResult $result): bool => $result->score >= $this->relevanceThreshold);

        return $this->streamEvents($question, array_values($parts), $topScore);
    }

    /**
     * @param  list<SearchResult>  $parts
     * @return Generator<int, AnswerText|AskDone|null>
     */
    private function streamEvents(string $question, array $parts, ?float $topScore): Generator
    {
        if ($parts === []) {
            yield new AskDone(isCovered: false, isCutOff: false, sources: [], topScore: $topScore, usage: null);

            return;
        }

        try {
            yield from $this->streamAnswer($question, $parts, $topScore);
        } catch (UpstreamException $exception) {
            // The reason goes to the log with the exception; the client gets only the error event.
            $message = "The model did not finish the answer: {$exception->getMessage()}";

            throw new AnswerUnavailableException($message, previous: $exception);
        }
    }

    /**
     * The first pieces are held back while they may still be the "not covered" marker, so the reader never sees it.
     *
     * @param  non-empty-list<SearchResult>  $parts
     * @return Generator<int, AnswerText|AskDone|null>
     */
    private function streamAnswer(string $question, array $parts, ?float $topScore): Generator
    {
        $userPrompt = AnswerPrompt::buildUserPrompt($question, $parts);
        // hrtime and not now(): a duration must not jump when the clock of the machine is corrected.
        $startedAt = hrtime(true);
        $firstTextAt = null;
        $heldText = '';
        $markerState = MarkerState::Possible;

        foreach ($this->llm->streamAnswer(AnswerPrompt::readSystemPrompt(), $userPrompt) as $event) {
            if ($event === null) {
                yield null;

                continue;
            }

            if ($event instanceof LlmFinish) {
                $hasText = $markerState !== MarkerState::Possible || trim($heldText) !== '';

                if ($firstTextAt === null || ! $hasText) {
                    throw new UpstreamException('The model gave an empty answer');
                }

                // The whole answer was so short that it could still be the start of the marker, for example "No".
                if ($markerState === MarkerState::Possible) {
                    yield new AnswerText($heldText);
                }

                $isCovered = $markerState !== MarkerState::Found;

                yield new AskDone(
                    isCovered: $isCovered,
                    isCutOff: $event->isCutOff,
                    sources: $isCovered ? $this->listPages($parts) : [],
                    topScore: $topScore,
                    usage: $this->createUsage($event, $startedAt, $firstTextAt),
                );

                return;
            }

            $firstTextAt ??= hrtime(true);

            if ($markerState !== MarkerState::Possible) {
                // After the marker nothing is shown: null keeps the caller informed.
                yield $markerState === MarkerState::Absent ? $event : null;

                continue;
            }

            $heldText .= $event->text;
            $markerState = MarkerState::detect($heldText, AnswerPrompt::NOT_COVERED_MARKER);

            yield $markerState === MarkerState::Absent ? new AnswerText($heldText) : null;
        }

        throw new UpstreamException('The model ended without a finish event');
    }

    /**
     * Several parts may come from one page: it is listed once, at the place of its best part.
     *
     * @param  list<SearchResult>  $parts
     * @return list<AskSource>
     */
    private function listPages(array $parts): array
    {
        $pages = [];

        foreach ($parts as $part) {
            $pages[$part->url] ??= new AskSource($part->title, $part->url);
        }

        return array_values($pages);
    }

    private function createUsage(LlmFinish $finish, int $startedAt, int $firstTextAt): AnswerUsage
    {
        $model = $this->llm->getModel();

        return new AnswerUsage(
            provider: $model->provider,
            model: $model->model,
            promptVersion: AnswerPrompt::VERSION,
            inputTokens: $finish->inputTokens,
            outputTokens: $finish->outputTokens,
            costUsd: $model->estimateCost($finish),
            firstTextMs: intdiv($firstTextAt - $startedAt, self::NS_PER_MS),
            answerMs: intdiv(hrtime(true) - $startedAt, self::NS_PER_MS),
        );
    }
}
