<?php

declare(strict_types=1);

namespace App\Data;

/** The end of the answer. */
final readonly class AskDone
{
    /**
     * @param  list<AskSource>  $sources
     * @param  float|null  $topScore  the score of the best part; null when nothing was found at all
     * @param  AnswerUsage|null  $usage  null when no part was relevant, so the model was not called
     */
    public function __construct(
        public bool $isCovered,
        public bool $isCutOff,
        public array $sources,
        public ?float $topScore,
        public ?AnswerUsage $usage,
    ) {}
}
