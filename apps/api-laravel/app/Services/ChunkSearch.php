<?php

declare(strict_types=1);

namespace App\Services;

use App\Data\SearchResult;
use App\Models\Chunk;
use Illuminate\Support\Facades\DB;

/** The database part of the search. */
final class ChunkSearch
{
    /**
     * `<=>` is the cosine distance of pgvector: 0 for the same direction, 1 for a right angle, 2 for the opposite.
     * Ordered by the distance itself, not by the score: only this form can use the HNSW index.
     */
    private const string NEAREST_CHUNKS_SQL = <<<'SQL'
        SELECT id, embedding <=> ?::vector AS distance
        FROM chunks
        WHERE embedding_model = ?
        ORDER BY distance
        LIMIT ?
        SQL;

    /**
     * The chunks nearest to the query, the best one first; only vectors of the same model and text format are compared.
     *
     * @param  list<float>  $queryVector
     * @return list<SearchResult>
     */
    public function findNearest(array $queryVector, string $embeddingModel, int $limit): array
    {
        // pgvector reads a vector from a text like [0.1,0.2], which is also how JSON writes a list of numbers.
        $vectorText = json_encode($queryVector, JSON_THROW_ON_ERROR);

        /** @var list<object{id: int, distance: float}> $rows */
        $rows = DB::select(self::NEAREST_CHUNKS_SQL, [$vectorText, $embeddingModel, $limit]);

        // Without `embedding`: 768 numbers per chunk that nobody reads. keyBy: `WHERE id IN (...)` keeps no order.
        $chunksById = Chunk::query()
            ->with('document:id,title,url')
            ->whereKey(array_column($rows, 'id'))
            ->get(['id', 'document_id', 'heading_path', 'content'])
            ->keyBy('id');

        $results = [];

        // The order of the first query.
        foreach ($rows as $row) {
            $chunk = $chunksById->get($row->id);

            // An ingest of api-node may have replaced the page between the queries.
            if ($chunk === null) {
                continue;
            }

            $results[] = new SearchResult(
                title: $chunk->document->title,
                url: $chunk->document->url,
                headingPath: $chunk->heading_path,
                content: $chunk->content,
                score: 1 - $row->distance,
            );
        }

        return $results;
    }
}
