<?php

declare(strict_types=1);

namespace App\Services;

use App\Contracts\Embedder;
use App\Data\QueryEmbedding;
use App\Data\SearchResult;
use App\Exceptions\SearchUnavailableException;
use App\Exceptions\UpstreamException;
use Illuminate\Support\Facades\Log;

final readonly class SearchService
{
    private const int NS_PER_MS = 1_000_000;

    public function __construct(
        private Embedder $embedder,
        private ChunkSearch $chunkSearch,
    ) {}

    /**
     * @return list<SearchResult>
     *
     * @throws SearchUnavailableException
     */
    public function search(string $query, int $limit): array
    {
        $embeddingModel = $this->embedder->getEmbeddingModel();
        // hrtime and not now(): a duration must not jump when the clock of the machine is corrected.
        $startedAt = hrtime(true);
        $embedding = $this->embedQuery($query);
        $embeddedAt = hrtime(true);
        $results = $this->chunkSearch->findNearest($embedding->vector, $embeddingModel, $limit);
        $finishedAt = hrtime(true);

        // Without the query: people may write personal things into it. The same fields as in api-node.
        Log::info('search done', [
            'embeddingModel' => $embeddingModel,
            'inputTokens' => $embedding->inputTokens,
            'embeddingMs' => intdiv($embeddedAt - $startedAt, self::NS_PER_MS),
            'databaseMs' => intdiv($finishedAt - $embeddedAt, self::NS_PER_MS),
            'resultCount' => count($results),
        ]);

        return $results;
    }

    private function embedQuery(string $query): QueryEmbedding
    {
        try {
            return $this->embedder->embedQuery($query);
        } catch (UpstreamException $exception) {
            // The reason goes to the log with the exception; the client gets only the 503.
            $message = "The query could not be embedded: {$exception->getMessage()}";

            throw new SearchUnavailableException($message, previous: $exception);
        }
    }
}
