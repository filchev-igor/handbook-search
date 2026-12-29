<?php

declare(strict_types=1);

namespace App\Enums;

/** The values of EMBEDDING_PROVIDER. */
enum EmbeddingProvider: string
{
    case Gemini = 'gemini';
    case Ollama = 'ollama';
    /** For tests: prepared vectors, no network and no cost. */
    case Fake = 'fake';
}
