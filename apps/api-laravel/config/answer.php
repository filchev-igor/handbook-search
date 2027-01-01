<?php

declare(strict_types=1);

// The same settings and defaults as apps/api-node/src/config.ts: both backends must answer from the same parts.
return [
    'provider' => env('LLM_PROVIDER', 'gemini'),
    // The lowest score of a part that the model may see. Numbers stay texts here; ConfigChecker checks them.
    'relevance_threshold' => env('RELEVANCE_THRESHOLD', '0.65'),
    // How many parts, at most, the model gets.
    'part_limit' => env('ANSWER_PART_LIMIT', '5'),
    // How long a finished answer is given again to the same question: 24 hours; 0 turns the cache off.
    'cache_ttl_seconds' => env('ANSWER_CACHE_TTL_SECONDS', '86400'),
    // Adds the model and its tokens to the last event of /api/ask, for the evals; also turns the cache off.
    'is_usage_exposed' => env('EXPOSE_USAGE', false),
    'gemini_api_key' => env('GEMINI_API_KEY'),
    'ollama_url' => env('OLLAMA_URL', 'http://ollama:11434'),
];
