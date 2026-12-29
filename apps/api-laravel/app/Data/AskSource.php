<?php

declare(strict_types=1);

namespace App\Data;

/** A page of the handbook. Its public fields become the JSON, so they are named as in contract/openapi.yaml. */
final readonly class AskSource
{
    public function __construct(
        public string $title,
        public string $url,
    ) {}
}
