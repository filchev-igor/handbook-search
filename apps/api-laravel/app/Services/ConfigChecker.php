<?php

declare(strict_types=1);

namespace App\Services;

final class ConfigChecker
{
    /** Where Laravel keeps a setting => the environment variable it comes from. */
    private const array REQUIRED_SETTINGS = [
        'database.connections.pgsql.host' => 'DB_HOST',
        'database.connections.pgsql.database' => 'DB_DATABASE',
        'database.connections.pgsql.username' => 'DB_USERNAME',
        'database.connections.pgsql.password' => 'DB_PASSWORD',
    ];

    /**
     * The names of the missing settings, never their values: a value may be a secret.
     *
     * @return list<string>
     */
    public function findMissingSettings(): array
    {
        $missingSettings = array_filter(
            self::REQUIRED_SETTINGS,
            fn (string $configKey): bool => in_array(config($configKey), [null, ''], true),
            ARRAY_FILTER_USE_KEY,
        );

        return array_values($missingSettings);
    }
}
