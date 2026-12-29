<?php

declare(strict_types=1);

namespace App\Services\Embedding;

use App\Enums\EmbeddingTextFormat;
use App\Exceptions\UpstreamException;

/**
 * What must be equal to api-node (format-embedding-text.ts, embedding-batch.ts, create-embedder.ts).
 * A difference gives no error, only an empty or a worse search.
 */
final class EmbeddingFormat
{
    /** The size of chunks.embedding. */
    public const int DIMENSIONS = 768;

    private const int TEXT_VERSION = 1;

    /** For example gemini-embedding-2/768/heading-content-v1. */
    public static function buildEmbeddingModel(string $model, EmbeddingTextFormat $textFormat): string
    {
        return sprintf('%s/%d/%s-v%d', $model, self::DIMENSIONS, $textFormat->value, self::TEXT_VERSION);
    }

    /** Both models are trained with this prefix for a question. */
    public static function formatQueryText(string $query): string
    {
        return "task: search result | query: {$query}";
    }

    /**
     * Checks a vector of a provider: the exact size, only numbers.
     *
     * @return list<float>
     *
     * @throws UpstreamException
     */
    public static function parseVector(mixed $rawVector): array
    {
        if (! is_array($rawVector) || count($rawVector) !== self::DIMENSIONS) {
            throw new UpstreamException('Unexpected embedding answer: no vector of '.self::DIMENSIONS.' numbers');
        }

        $vector = [];

        foreach ($rawVector as $value) {
            if (! is_int($value) && ! is_float($value)) {
                throw new UpstreamException('Unexpected embedding answer: the vector holds something else than numbers');
            }

            $vector[] = (float) $value;
        }

        return $vector;
    }
}
