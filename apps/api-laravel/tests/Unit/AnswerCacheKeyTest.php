<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Data\LlmModel;
use App\Services\Answer\AnswerCacheKey;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class AnswerCacheKeyTest extends TestCase
{
    private const string QUESTION = "Who is ON call\t at  the Žalgiris weekend?";

    /** The example of `x-answer-cache` in contract/openapi.yaml; build-answer-cache-key.test.ts has the same one. */
    private const string CONTRACT_KEY = '70c60a7dd71ab77f1a738ca9751281c7cae801d738694f6bf9bb7ebf547653c4';

    public function test_it_gives_the_key_of_the_example_in_the_contract(): void
    {
        $this->assertSame(self::CONTRACT_KEY, self::createKey()->build(self::QUESTION));
    }

    public function test_it_is_the_same_for_other_spaces_and_another_case_of_latin_letters(): void
    {
        $this->assertSame(self::CONTRACT_KEY, self::createKey()->build("who is on call at the Žalgiris\nweekend?"));
    }

    public function test_it_keeps_the_case_of_other_alphabets(): void
    {
        $this->assertNotSame(self::CONTRACT_KEY, self::createKey()->build('who is on call at the žalgiris weekend?'));
    }

    /** @return array<string, array{AnswerCacheKey}> */
    public static function provideOtherKeys(): array
    {
        return [
            'prompt' => [self::createKey(promptVersion: 'answer-v3')],
            'model' => [self::createKey(model: 'other')],
            'provider' => [self::createKey(provider: 'ollama')],
            'embedding model' => [self::createKey(embeddingModel: 'gemini-embedding-2/768/content-v1')],
            'threshold' => [self::createKey(relevanceThreshold: 0.66)],
            'number of parts' => [self::createKey(partLimit: 6)],
        ];
    }

    #[DataProvider('provideOtherKeys')]
    public function test_it_is_another_one_for_another(AnswerCacheKey $cacheKey): void
    {
        $this->assertNotSame(self::CONTRACT_KEY, $cacheKey->build(self::QUESTION));
    }

    private static function createKey(
        string $promptVersion = 'answer-v2',
        string $provider = 'gemini',
        string $model = 'gemini-3.5-flash-lite',
        string $embeddingModel = 'gemini-embedding-2/768/heading-content-v1',
        float $relevanceThreshold = 0.65,
        int $partLimit = 5,
    ): AnswerCacheKey {
        $llmModel = new LlmModel($provider, $model);

        return new AnswerCacheKey($promptVersion, $llmModel, $embeddingModel, $relevanceThreshold, $partLimit);
    }
}
