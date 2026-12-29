<?php

declare(strict_types=1);

namespace App\Data;

/** Which model answers and what it costs, for the log and the evals. */
final readonly class LlmModel
{
    private const int TOKENS_PER_PRICE_UNIT = 1_000_000;

    /** The same as in api-node (estimate-cost.ts). */
    private const int COST_DECIMALS = 8;

    public function __construct(
        public string $provider,
        public string $model,
        public float $usdPerMillionInputTokens = 0.0,
        public float $usdPerMillionOutputTokens = 0.0,
    ) {}

    /** The price of one answer in USD; null when the provider did not count the tokens. */
    public function estimateCost(LlmFinish $finish): ?float
    {
        if ($finish->inputTokens === null || $finish->outputTokens === null) {
            return null;
        }

        // 2,500 × 0.3 + 400 × 2.5 = 1,750; divided by a million: 0.00175 USD.
        $inputCost = $finish->inputTokens * $this->usdPerMillionInputTokens;
        $outputCost = $finish->outputTokens * $this->usdPerMillionOutputTokens;

        $cost = ($inputCost + $outputCost) / self::TOKENS_PER_PRICE_UNIT;

        // Without it the log shows 0.0005770999999999999 in place of 0.0005771.
        return round($cost, self::COST_DECIMALS);
    }
}
