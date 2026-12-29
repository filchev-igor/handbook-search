<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\EmbeddingProvider;
use App\Enums\EmbeddingTextFormat;

final class ConfigChecker
{
    private const string TEST_DATABASE_SUFFIX = '_test';

    /** Where Laravel keeps a setting => the environment variable it comes from. */
    private const array REQUIRED_SETTINGS = [
        'database.connections.pgsql.host' => 'DB_HOST',
        'database.connections.pgsql.database' => 'DB_DATABASE',
        'database.connections.pgsql.username' => 'DB_USERNAME',
        'database.connections.pgsql.password' => 'DB_PASSWORD',
    ];

    /** Needed only when the embeddings come from Gemini. */
    private const array GEMINI_SETTINGS = ['embedding.gemini_api_key' => 'GEMINI_API_KEY'];

    /**
     * The names of the missing settings, never their values: a value may be a secret.
     *
     * @return list<string>
     */
    public function findMissingSettings(): array
    {
        $requiredSettings = self::REQUIRED_SETTINGS;

        if (config('embedding.provider') === EmbeddingProvider::Gemini->value) {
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
        $problems = [];
        $providers = array_column(EmbeddingProvider::cases(), 'value');
        $textFormats = array_column(EmbeddingTextFormat::cases(), 'value');

        if (! in_array(config('embedding.provider'), $providers, true)) {
            $problems[] = 'EMBEDDING_PROVIDER must be one of: '.implode(', ', $providers);
        }

        if (! in_array(config('embedding.text_format'), $textFormats, true)) {
            $problems[] = 'EMBEDDING_TEXT_FORMAT must be one of: '.implode(', ', $textFormats);
        }

        if ($this->isFakeOnRealDatabase()) {
            $problems[] = 'EMBEDDING_PROVIDER=fake works only with a database whose name ends with _test';
        }

        return $problems;
    }

    /** The same rule as in api-node: a fake never answers from the main database. */
    private function isFakeOnRealDatabase(): bool
    {
        $database = config('database.connections.pgsql.database');
        $isTestDatabase = is_string($database) && str_ends_with($database, self::TEST_DATABASE_SUFFIX);

        return config('embedding.provider') === EmbeddingProvider::Fake->value && ! $isTestDatabase;
    }
}
