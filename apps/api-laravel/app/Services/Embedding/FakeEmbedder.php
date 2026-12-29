<?php

declare(strict_types=1);

namespace App\Services\Embedding;

use App\Contracts\Embedder;
use App\Data\QueryEmbedding;
use App\Enums\EmbeddingTextFormat;

/** For tests: vectors by a topic word, the same as in api-node (fake-embeddings.ts), without a network. */
final readonly class FakeEmbedder implements Embedder
{
    private const string MODEL = 'fake-embedding';

    private const array TOPICS = ['on call', 'expense'];

    public function __construct(private EmbeddingTextFormat $textFormat) {}

    public function getEmbeddingModel(): string
    {
        return EmbeddingFormat::buildEmbeddingModel(self::MODEL, $this->textFormat);
    }

    /** One number is 1 and the rest are 0: position 0 for a text without a topic, then one position per topic. */
    public function embedQuery(string $query): QueryEmbedding
    {
        $lowerCaseQuery = mb_strtolower($query);
        $topicKey = array_find_key(self::TOPICS, fn (string $topic): bool => str_contains($lowerCaseQuery, $topic));
        $topicPosition = $topicKey === null ? 0 : $topicKey + 1;
        $vector = array_map(
            fn (int $position): float => $position === $topicPosition ? 1.0 : 0.0,
            range(0, EmbeddingFormat::DIMENSIONS - 1),
        );

        return new QueryEmbedding($vector, inputTokens: 0);
    }
}
