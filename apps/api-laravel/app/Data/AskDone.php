<?php

declare(strict_types=1);

namespace App\Data;

/** The end of the answer. */
final readonly class AskDone
{
    /**
     * @param  list<AskSource>  $sources
     * @param  float|null  $topScore  the score of the best part; null when nothing was found at all
     * @param  AnswerUsage|null  $usage  null when the model was not called: no part was relevant, or the answer was stored
     * @param  bool  $isCached  the answer came from the cache, so there was no search either
     */
    public function __construct(
        public bool $isCovered,
        public bool $isCutOff,
        public array $sources,
        public ?float $topScore,
        public ?AnswerUsage $usage,
        public bool $isCached = false,
    ) {}
}
