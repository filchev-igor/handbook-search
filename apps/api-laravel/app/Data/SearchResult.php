<?php

declare(strict_types=1);

namespace App\Data;

/** One item of the answer. Its public fields become the JSON, so they are named as in contract/openapi.yaml. */
final readonly class SearchResult
{
    public function __construct(
        public string $title,
        public string $url,
        public string $headingPath,
        public string $content,
        public float $score,
    ) {}
}
