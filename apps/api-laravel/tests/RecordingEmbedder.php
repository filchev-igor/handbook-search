<?php

declare(strict_types=1);

namespace Tests;

use App\Contracts\Embedder;
use App\Data\QueryEmbedding;
use App\Exceptions\UpstreamException;

/** Gives one vector for every query (or fails) and remembers the queries, because a real one is a paid call. */
final class RecordingEmbedder implements Embedder
{
    /** @var list<string> */
    public private(set) array $queries = [];

    /** @param list<float> $vector */
    public function __construct(
        private readonly string $embeddingModel,
        private readonly array $vector,
        private readonly ?UpstreamException $failure = null,
    ) {}

    public function getEmbeddingModel(): string
    {
        return $this->embeddingModel;
    }

    public function embedQuery(string $query): QueryEmbedding
    {
        $this->queries[] = $query;

        if ($this->failure !== null) {
            throw $this->failure;
        }

        return new QueryEmbedding($this->vector, inputTokens: 4);
    }
}
