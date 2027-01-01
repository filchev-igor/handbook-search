<?php

declare(strict_types=1);

namespace App\Data;

/** A finished answer, as in the table answer_cache. */
final readonly class CachedAnswer
{
    /**
     * @param  string  $text  empty when the handbook does not cover the question
     * @param  list<AskSource>  $sources
     */
    public function __construct(
        public string $text,
        public bool $isCovered,
        public array $sources,
    ) {}
}
