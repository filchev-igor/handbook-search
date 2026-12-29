<?php

declare(strict_types=1);

// The same settings and defaults as apps/api-node/src/config.ts: both backends must search the same vectors.
return [
    'provider' => env('EMBEDDING_PROVIDER', 'gemini'),
    'text_format' => env('EMBEDDING_TEXT_FORMAT', 'heading-content'),
    'gemini_api_key' => env('GEMINI_API_KEY'),
    'ollama_url' => env('OLLAMA_URL', 'http://ollama:11434'),
];
