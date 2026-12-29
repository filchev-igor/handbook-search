<?php

declare(strict_types=1);

namespace App\Data;

/** The model ended its answer. */
final readonly class LlmFinish
{
    /**
     * @param  bool  $isCutOff  the answer hit the limit of output tokens, so its end is missing
     * @param  int|null  $inputTokens  counted by the provider; null when it does not say
     * @param  int|null  $outputTokens  with the tokens of thinking: they are billed as output
     */
    public function __construct(
        public bool $isCutOff,
        public ?int $inputTokens,
        public ?int $outputTokens,
    ) {}
}
