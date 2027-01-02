<?php

declare(strict_types=1);

namespace App\Providers;

use App\Contracts\Embedder;
use App\Contracts\LlmClient;
use App\Enums\EmbeddingProvider;
use App\Enums\EmbeddingTextFormat;
use App\Enums\LlmProvider;
use App\Http\AnswerStream;
use App\Services\Answer\AnswerCache;
use App\Services\Answer\AnswerCacheKey;
use App\Services\Answer\AnswerPrompt;
use App\Services\AskService;
use App\Services\CachedAskService;
use App\Services\Embedding\FakeEmbedder;
use App\Services\Embedding\GeminiEmbedder;
use App\Services\Embedding\OllamaEmbedder;
use App\Services\Llm\FakeLlm;
use App\Services\Llm\GeminiLlm;
use App\Services\Llm\OllamaLlm;
use App\Services\ProviderClient;
use App\Services\ProviderStreamClient;
use App\Services\SearchService;
use GuzzleHttp\TransportSharing;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Support\ServiceProvider;

/** Tells Laravel which class to give to code that asks for an interface. */
final class AppServiceProvider extends ServiceProvider
{
    /** All attempts together: a person waits for this answer. The same limit as in api-node (search.ts). */
    private const float QUERY_EMBEDDING_TIMEOUT_SECONDS = 10.0;

    public function register(): void
    {
        $this->app->bind(Embedder::class, $this->createEmbedder(...));
        $this->app->bind(LlmClient::class, $this->createLlmClient(...));
        $this->app->bind(AskService::class, $this->createAskService(...));
        $this->app->bind(CachedAskService::class, $this->createCachedAskService(...));
        $this->app->bind(AnswerStream::class, $this->createAnswerStream(...));
    }

    private function createCachedAskService(Application $app): CachedAskService
    {
        $cache = $this->isAnswerCacheEnabled() ? $this->createAnswerCache($app) : null;

        return new CachedAskService($app->make(AskService::class), $cache);
    }

    /** The same rule as in api-node: evals measure the model, and a prepared answer of a fake must never be stored. */
    private function isAnswerCacheEnabled(): bool
    {
        $isUsageExposed = filter_var(config('answer.is_usage_exposed'), FILTER_VALIDATE_BOOLEAN);
        $hasFakeProvider = config('answer.provider') === LlmProvider::Fake->value
            || config('embedding.provider') === EmbeddingProvider::Fake->value;

        return (int) config()->string('answer.cache_ttl_seconds') > 0 && ! $isUsageExposed && ! $hasFakeProvider;
    }

    private function createAnswerCache(Application $app): AnswerCache
    {
        $cacheKey = new AnswerCacheKey(
            AnswerPrompt::VERSION,
            $app->make(LlmClient::class)->getModel(),
            $app->make(Embedder::class)->getEmbeddingModel(),
            relevanceThreshold: (float) config()->string('answer.relevance_threshold'),
            partLimit: (int) config()->string('answer.part_limit'),
        );

        return new AnswerCache($cacheKey, ttlSeconds: (int) config()->string('answer.cache_ttl_seconds'));
    }

    private function createAskService(Application $app): AskService
    {
        return new AskService(
            $app->make(SearchService::class),
            $app->make(LlmClient::class),
            partLimit: (int) config()->string('answer.part_limit'),
            relevanceThreshold: (float) config()->string('answer.relevance_threshold'),
        );
    }

    private function createAnswerStream(Application $app): AnswerStream
    {
        $isUsageExposed = filter_var(config('answer.is_usage_exposed'), FILTER_VALIDATE_BOOLEAN);
        $model = $app->make(LlmClient::class)->getModel();

        return new AnswerStream($isUsageExposed, $model);
    }

    /** PREFER and not REQUIRE: without the support of curl every call gets a new connection, which is slower but works. */
    private function getTransportSharing(): string
    {
        $isShared = filter_var(config('provider_connections.is_shared'), FILTER_VALIDATE_BOOLEAN);

        return $isShared ? TransportSharing::PERSISTENT_PREFER : TransportSharing::NONE;
    }

    private function createLlmClient(): LlmClient
    {
        $provider = LlmProvider::from(config()->string('answer.provider'));
        $streamClient = new ProviderStreamClient($this->getTransportSharing());

        return match ($provider) {
            LlmProvider::Gemini => new GeminiLlm($streamClient, apiKey: trim(config()->string('answer.gemini_api_key'))),
            LlmProvider::Ollama => new OllamaLlm($streamClient, baseUrl: config()->string('answer.ollama_url')),
            LlmProvider::Fake => new FakeLlm,
        };
    }

    private function createEmbedder(): Embedder
    {
        $provider = EmbeddingProvider::from(config()->string('embedding.provider'));
        $textFormat = EmbeddingTextFormat::from(config()->string('embedding.text_format'));
        $providerClient = new ProviderClient($this->getTransportSharing());

        return match ($provider) {
            EmbeddingProvider::Gemini => new GeminiEmbedder(
                $providerClient,
                $textFormat,
                apiKey: trim(config()->string('embedding.gemini_api_key')),
                timeoutSeconds: self::QUERY_EMBEDDING_TIMEOUT_SECONDS,
            ),
            EmbeddingProvider::Ollama => new OllamaEmbedder(
                $providerClient,
                $textFormat,
                baseUrl: config()->string('embedding.ollama_url'),
                timeoutSeconds: self::QUERY_EMBEDDING_TIMEOUT_SECONDS,
            ),
            EmbeddingProvider::Fake => new FakeEmbedder($textFormat),
        };
    }
}
