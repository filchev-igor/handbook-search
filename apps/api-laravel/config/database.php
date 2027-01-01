<?php

declare(strict_types=1);

// Seconds to get a connection, as in api-node.
$connectTimeoutSeconds = 2;

return [
    'default' => 'pgsql',

    // Read only: compose sets PGOPTIONS, so PostgreSQL itself refuses every write of this app (decision 2). The one
    // exception is the transaction of AnswerCache.php (decision 128).
    'connections' => [
        'pgsql' => [
            'driver' => 'pgsql',
            'host' => env('DB_HOST'),
            'port' => env('DB_PORT', '5432'),
            'database' => env('DB_DATABASE'),
            'username' => env('DB_USERNAME'),
            'password' => env('DB_PASSWORD'),
            'charset' => 'utf8',
            'prefix' => '',
            'search_path' => 'public',
            'sslmode' => env('DB_SSLMODE', 'prefer'),
            'options' => [PDO::ATTR_TIMEOUT => $connectTimeoutSeconds],
        ],
    ],
];
