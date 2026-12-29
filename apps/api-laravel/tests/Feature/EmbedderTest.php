<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\Embedder;
use App\Exceptions\UpstreamException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

final class EmbedderTest extends TestCase
{
    private const int VECTOR_SIZE = 768;

    private const string API_KEY = 'secret-key';

    /** @return array<string, array{string, string, string}> */
    public static function provideEmbeddingModels(): array
    {
        return [
            'gemini' => ['gemini', 'heading-content', 'gemini-embedding-2/768/heading-content-v1'],
            'gemini, text alone' => ['gemini', 'content', 'gemini-embedding-2/768/content-v1'],
            'ollama' => ['ollama', 'heading-content', 'embeddinggemma:300m/768/heading-content-v1'],
            'fake' => ['fake', 'heading-content', 'fake-embedding/768/heading-content-v1'],
        ];
    }

    #[DataProvider('provideEmbeddingModels')]
    public function test_it_names_the_model_exactly_as_api_node_stores_it(
        string $provider,
        string $textFormat,
        string $embeddingModel,
    ): void {
        $embedder = $this->createEmbedder($provider, $textFormat);

        $this->assertSame($embeddingModel, $embedder->getEmbeddingModel());
    }

    public function test_gemini_gets_the_request_of_api_node_with_the_key_only_in_the_header(): void
    {
        Http::fake(['*' => Http::response($this->createGeminiAnswer(0.5))]);

        $embedding = $this->createEmbedder('gemini')->embedQuery('Who is on call?');

        $this->assertSame(array_fill(0, self::VECTOR_SIZE, 0.5), $embedding->vector);
        $this->assertSame(7, $embedding->inputTokens);
        Http::assertSentCount(1);
        Http::assertSent(function (Request $request): bool {
            $this->assertSame(
                'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:batchEmbedContents',
                $request->url(),
            );
            $this->assertSame([self::API_KEY], $request->header('x-goog-api-key'));
            $this->assertSame(['requests' => [[
                'model' => 'models/gemini-embedding-2',
                'content' => ['parts' => [['text' => 'task: search result | query: Who is on call?']]],
                'embedContentConfig' => ['outputDimensionality' => self::VECTOR_SIZE, 'autoTruncate' => false],
            ]]], $request->data());

            return true;
        });
    }

    public function test_ollama_gets_the_request_of_api_node(): void
    {
        $answer = ['embeddings' => [array_fill(0, self::VECTOR_SIZE, 0.5)], 'prompt_eval_count' => 5];

        Http::fake(['*' => Http::response($answer)]);

        $embedding = $this->createEmbedder('ollama')->embedQuery('Who is on call?');

        $this->assertCount(self::VECTOR_SIZE, $embedding->vector);
        $this->assertSame(5, $embedding->inputTokens);
        Http::assertSent(function (Request $request): bool {
            $this->assertSame('http://ollama:11434/api/embed', $request->url());
            $this->assertSame([
                'model' => 'embeddinggemma:300m',
                'input' => ['task: search result | query: Who is on call?'],
                'truncate' => false,
            ], $request->data());

            return true;
        });
    }

    public function test_the_fake_gives_one_position_per_topic(): void
    {
        $embedder = $this->createEmbedder('fake');

        $this->assertSame(0, array_search(1.0, $embedder->embedQuery('How do I bake bread?')->vector, true));
        $this->assertSame(1, array_search(1.0, $embedder->embedQuery('Who is On Call?')->vector, true));
        $this->assertSame(2, array_search(1.0, $embedder->embedQuery('An expense')->vector, true));
    }

    /** @return array<string, array{mixed}> */
    public static function provideUnusableAnswers(): array
    {
        return [
            'a vector of another size' => [['embeddings' => [['values' => array_fill(0, 3_072, 0.5)]]]],
            'a vector with a text in it' => [['embeddings' => [['values' => array_fill(0, self::VECTOR_SIZE, 'a')]]]],
            'no vector' => [['embeddings' => []]],
            'no JSON' => ['<html></html>'],
        ];
    }

    #[DataProvider('provideUnusableAnswers')]
    public function test_it_refuses_an_answer_with(mixed $answer): void
    {
        Http::fake(['*' => Http::response(is_array($answer) ? $answer : '<html></html>')]);

        $this->expectException(UpstreamException::class);

        $this->createEmbedder('gemini')->embedQuery('q');
    }

    public function test_it_repeats_the_call_after_429_and_5xx_with_growing_pauses(): void
    {
        Sleep::fake(syncWithCarbon: true);
        Http::fakeSequence()
            ->push('quota', 429)
            ->push('broken', 500)
            ->push('broken', 503)
            ->push($this->createGeminiAnswer(0.5));

        $embedding = $this->createEmbedder('gemini')->embedQuery('q');

        $this->assertCount(self::VECTOR_SIZE, $embedding->vector);
        Http::assertSentCount(4);
        Sleep::assertSequence([Sleep::for(1)->seconds(), Sleep::for(2)->seconds(), Sleep::for(4)->seconds()]);
    }

    public function test_it_gives_up_after_four_attempts_without_the_key_in_the_reason(): void
    {
        Sleep::fake(syncWithCarbon: true);
        Http::fake(['*' => Http::response('quota is over', 429)]);

        $reason = $this->catchFailure();

        $this->assertStringContainsString('429: quota is over', $reason);
        $this->assertStringNotContainsString(self::API_KEY, $reason);
        Http::assertSentCount(4);
    }

    public function test_it_does_not_repeat_a_call_that_was_refused_or_redirected(): void
    {
        Http::fakeSequence()->push('wrong key', 403)->push('', 302, ['Location' => 'https://example.com']);

        $this->assertStringContainsString('403', $this->catchFailure());
        $this->assertStringContainsString('302', $this->catchFailure());
        Http::assertSentCount(2);
    }

    public function test_it_does_not_repeat_a_call_after_a_network_error(): void
    {
        Http::fake(['*' => Http::failedConnection()]);

        $this->assertStringContainsString('cannot be reached', $this->catchFailure());
        Http::assertSentCount(1);
    }

    public function test_all_attempts_together_get_ten_seconds(): void
    {
        $this->freezeTime();
        Sleep::fake(syncWithCarbon: true);

        $timeouts = [];

        // Every attempt takes 4 s and fails.
        Http::fake(function (Request $request, array $options) use (&$timeouts) {
            $timeouts[] = $options['timeout'];
            $this->travel(4)->seconds();

            return Http::response('broken', 500);
        });

        $this->catchFailure();

        // 10 s; then 10 - 4 - a pause of 1 = 5 s; then 5 - 4 - a pause of 2 is below 0, so there is no third attempt.
        $this->assertEquals([10, 5], $timeouts);
    }

    private function createEmbedder(string $provider, string $textFormat = 'heading-content'): Embedder
    {
        config([
            'embedding.provider' => $provider,
            'embedding.text_format' => $textFormat,
            'embedding.gemini_api_key' => self::API_KEY,
            'embedding.ollama_url' => 'http://ollama:11434',
        ]);

        return app(Embedder::class);
    }

    /** @return array<string, mixed> */
    private function createGeminiAnswer(float $value): array
    {
        return [
            'embeddings' => [['values' => array_fill(0, self::VECTOR_SIZE, $value)]],
            'usageMetadata' => ['promptTokenCount' => 7],
        ];
    }

    private function catchFailure(): string
    {
        try {
            $this->createEmbedder('gemini')->embedQuery('q');
        } catch (UpstreamException $exception) {
            return $exception->getMessage();
        }

        $this->fail('The call was expected to fail');
    }
}
