<?php

declare(strict_types=1);

use Monolog\Formatter\JsonFormatter;
use Monolog\Handler\StreamHandler;

// LOG_LEVEL is shared with api-node, and three of its names do not exist in PHP.
$level = match (env('LOG_LEVEL', 'info')) {
    'fatal' => 'critical',
    'trace' => 'debug',
    'silent' => 'emergency',
    default => env('LOG_LEVEL', 'info'),
};

return [
    'default' => env('LOG_CHANNEL', 'stderr'),

    'channels' => [
        // One JSON object on a line, read with `docker compose logs api-laravel`.
        'stderr' => [
            'driver' => 'monolog',
            'level' => $level,
            'handler' => StreamHandler::class,
            'handler_with' => ['stream' => 'php://stderr'],
            'formatter' => JsonFormatter::class,
        ],
    ],
];
