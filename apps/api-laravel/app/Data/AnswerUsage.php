<?php

declare(strict_types=1);

namespace App\Data;

/** Which model wrote the answer, what it cost and how long it took. */
final readonly class AnswerUsage
{
    /**
     * @param  float|null  $costUsd  null when the provider did not count the tokens
     * @param  int  $firstTextMs  from the call of the model to the first piece of its text
     */
    public function __construct(
        public string $provider,
        public string $model,
        public string $promptVersion,
        public ?int $inputTokens,
        public ?int $outputTokens,
        public ?float $costUsd,
        public int $firstTextMs,
        public int $answerMs,
    ) {}
}
