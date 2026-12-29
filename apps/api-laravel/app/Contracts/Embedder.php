<?php

declare(strict_types=1);

namespace App\Contracts;

use App\Data\QueryEmbedding;
use App\Exceptions\UpstreamException;

/** Turns a question into a vector. Only questions: the vectors of the handbook are made by api-node. */
interface Embedder
{
    /** Model, vector size and text format, as in chunks.embedding_model: only equal values can be compared. */
    public function getEmbeddingModel(): string;

    /** @throws UpstreamException when the provider fails or its answer is not usable */
    public function embedQuery(string $query): QueryEmbedding;
}
