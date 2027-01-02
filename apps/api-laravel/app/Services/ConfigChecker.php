<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\EmbeddingProvider;
use App\Enums\EmbeddingTextFormat;
use App\Enums\LlmProvider;

final class ConfigChecker
{
    private const string TEST_DATABASE_SUFFIX = '_test';

    /** The highest limit of /api/search, as in api-node. */
    private const int MAX_PART_LIMIT = 20;

    /** 30 days, as in api-node: a longer time is more likely a mistake, for example milliseconds. */
    private const int MAX_CACHE_TTL_SECONDS = 2_592_000;

    /** Where Laravel keeps a setting => the environment variable it comes from. */
    private const array REQUIRED_SETTINGS = [
        'database.connections.pgsql.host' => 'DB_HOST',
        'database.connections.pgsql.database' => 'DB_DATABASE',
        'database.connections.pgsql.username' => 'DB_USERNAME',
        'database.connections.pgsql.password' => 'DB_PASSWORD',
    ];

    /** Needed only when Gemini makes the embeddings or writes the answers. */
    private const array GEMINI_SETTINGS = ['embedding.gemini_api_key' => 'GEMINI_API_KEY'];

    /** Which setting chooses a provider => its environment variable. */
    private const array PROVIDER_SETTINGS = [
        'embedding.provider' => 'EMBEDDING_PROVIDER',
        'answer.provider' => 'LLM_PROVIDER',
    ];

    /**
     * The names of the missing settings, never their values: a value may be a secret.
     *
     * @return list<string>
     */
    public function findMissingSettings(): array
    {
        $requiredSettings = self::REQUIRED_SETTINGS;
        $providers = [config('embedding.provider'), config('answer.provider')];

        if (in_array(EmbeddingProvider::Gemini->value, $providers, true)) {
            $requiredSettings = [...$requiredSettings, ...self::GEMINI_SETTINGS];
        }

        $missingSettings = array_filter(
            $requiredSettings,
            fn (string $configKey): bool => in_array(config($configKey), [null, ''], true),
            ARRAY_FILTER_USE_KEY,
        );

        return array_values($missingSettings);
    }

    /**
     * What is wrong with the settings that are there, one sentence for each.
     *
     * @return list<string>
     */
    public function findInvalidSettings(): array
    {
        return [...$this->findUnknownValues(), ...$this->findInvalidNumbers(), ...$this->findFakesOnRealDatabase()];
    }

    /** @return list<string> */
    private function findUnknownValues(): array
    {
        $problems = [];
        $embeddingProviders = array_column(EmbeddingProvider::cases(), 'value');
        $textFormats = array_column(EmbeddingTextFormat::cases(), 'value');
        $llmProviders = array_column(LlmProvider::cases(), 'value');
        $isUsageExposed = filter_var(config('answer.is_usage_exposed'), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        $sharingSetting = config('provider_connections.is_shared');
        $isConnectionShared = filter_var($sharingSetting, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

        if (! in_array(config('embedding.provider'), $embeddingProviders, true)) {
            $problems[] = 'EMBEDDING_PROVIDER must be one of: '.implode(', ', $embeddingProviders);
        }

        if (! in_array(config('embedding.text_format'), $textFormats, true)) {
            $problems[] = 'EMBEDDING_TEXT_FORMAT must be one of: '.implode(', ', $textFormats);
        }

        if (! in_array(config('answer.provider'), $llmProviders, true)) {
            $problems[] = 'LLM_PROVIDER must be one of: '.implode(', ', $llmProviders);
        }

        if ($isUsageExposed === null) {
            $problems[] = 'EXPOSE_USAGE must be true or false';
        }

        if ($isConnectionShared === null) {
            $problems[] = 'SHARE_PROVIDER_CONNECTIONS must be true or false';
        }

        return $problems;
    }

    /** @return list<string> */
    private function findInvalidNumbers(): array
    {
        $problems = [];
        $threshold = filter_var(config('answer.relevance_threshold'), FILTER_VALIDATE_FLOAT);
        $partLimitRange = ['options' => ['min_range' => 1, 'max_range' => self::MAX_PART_LIMIT]];
        $partLimit = filter_var(config('answer.part_limit'), FILTER_VALIDATE_INT, $partLimitRange);
        $cacheTtlRange = ['options' => ['min_range' => 0, 'max_range' => self::MAX_CACHE_TTL_SECONDS]];
        $cacheTtl = filter_var(config('answer.cache_ttl_seconds'), FILTER_VALIDATE_INT, $cacheTtlRange);

        // Above 0: with 0 every part would pass, and "not covered" would depend on the model alone.
        if ($threshold === false || $threshold <= 0 || $threshold > 1) {
            $problems[] = 'RELEVANCE_THRESHOLD must be a number above 0 and at most 1';
        }

        if ($partLimit === false) {
            $problems[] = 'ANSWER_PART_LIMIT must be a whole number from 1 to '.self::MAX_PART_LIMIT;
        }

        if ($cacheTtl === false) {
            $problems[] = 'ANSWER_CACHE_TTL_SECONDS must be a whole number from 0 to '.self::MAX_CACHE_TTL_SECONDS;
        }

        return $problems;
    }

    /**
     * The same rule as in api-node: a fake never answers from the main database.
     *
     * @return list<string>
     */
    private function findFakesOnRealDatabase(): array
    {
        $database = config('database.connections.pgsql.database');
        $isTestDatabase = is_string($database) && str_ends_with($database, self::TEST_DATABASE_SUFFIX);

        if ($isTestDatabase) {
            return [];
        }

        $fakeSettings = array_filter(
            self::PROVIDER_SETTINGS,
            fn (string $configKey): bool => config($configKey) === EmbeddingProvider::Fake->value,
            ARRAY_FILTER_USE_KEY,
        );

        return array_values(array_map(
            fn (string $name): string => "{$name}=fake works only with a database whose name ends with _test",
            $fakeSettings,
        ));
    }
}
