<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Data\LlmFinish;
use App\Data\LlmModel;
use PHPUnit\Framework\TestCase;

final class LlmModelTest extends TestCase
{
    public function test_the_price_has_no_tail_of_the_float_calculation(): void
    {
        // Without the rounding: 0.0005770999999999999.
        $this->assertSame(0.0005771, $this->estimateCost(1_257, 80));
    }

    public function test_the_price_is_unknown_when_the_provider_did_not_count_the_tokens(): void
    {
        $this->assertNull($this->estimateCost(null, 80));
        $this->assertNull($this->estimateCost(1_257, null));
    }

    private function estimateCost(?int $inputTokens, ?int $outputTokens): ?float
    {
        $model = new LlmModel('test', 'test-llm', usdPerMillionInputTokens: 0.3, usdPerMillionOutputTokens: 2.5);

        return $model->estimateCost(new LlmFinish(false, $inputTokens, $outputTokens));
    }
}
