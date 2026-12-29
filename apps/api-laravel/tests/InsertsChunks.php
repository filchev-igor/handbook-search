<?php

declare(strict_types=1);

namespace Tests;

use Illuminate\Support\Facades\DB;

/** Pages for the tests that search. The rows live only inside a transaction that is rolled back. */
trait InsertsChunks
{
    private const int VECTOR_SIZE = 768;

    private const string MODEL = 'php-test-model';

    private const string PAGE_URL = 'https://example.com/';

    private function beginWritableTransaction(): void
    {
        DB::beginTransaction();
        // The connection is read only (PGOPTIONS); this allows writes in this one transaction.
        DB::statement('SET TRANSACTION READ WRITE');
    }

    /**
     * A vector in the plane of the first two axes: 0 degrees is the query, 90 degrees has nothing in common with it.
     *
     * @return list<float>
     */
    private function createVector(float $degrees): array
    {
        $radians = deg2rad($degrees);

        return [cos($radians), sin($radians), ...array_fill(0, self::VECTOR_SIZE - 2, 0.0)];
    }

    /**
     * One page with these chunks, inserted in this order.
     *
     * @param  array<string, float|int|null>  $degreesByContent  the angle of each vector to the query
     */
    private function insertChunks(
        array $degreesByContent,
        ?string $embeddingModel = self::MODEL,
        string $url = self::PAGE_URL,
    ): void {
        $documentId = DB::table('documents')->insertGetId([
            'source_path' => uniqid('php-test-', more_entropy: true),
            'url' => $url,
            'title' => 'Page',
            'content_hash' => 'hash',
        ]);
        $position = 0;

        foreach ($degreesByContent as $content => $degrees) {
            DB::table('chunks')->insert([
                'document_id' => $documentId,
                'position' => $position,
                'heading_path' => 'Page > Part',
                'content' => $content,
                'embedding' => $degrees === null ? null : json_encode($this->createVector($degrees)),
                'embedding_model' => $embeddingModel,
            ]);
            $position++;
        }
    }
}
