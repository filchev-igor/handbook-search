<?php

declare(strict_types=1);

namespace App\Data;

final readonly class QueryEmbedding
{
    /**
     * @param  list<float>  $vector
     * @param  int|null  $inputTokens  counted by the provider; null when it does not say
     */
    public function __construct(
        public array $vector,
        public ?int $inputTokens,
    ) {}
}
