<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Data\AskSource;
use App\Data\CachedAnswer;
use App\Data\LlmModel;
use App\Services\Answer\AnswerCache;
use App\Services\Answer\AnswerCacheKey;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** In the read-only session of production: the other tests of the cache run in a transaction that already allows writes. */
final class AnswerCacheWriteTest extends TestCase
{
    protected function tearDown(): void
    {
        DB::transaction(function (): void {
            DB::statement('SET TRANSACTION READ WRITE');
            DB::table('answer_cache')->delete();
        });

        parent::tearDown();
    }

    public function test_the_cache_writes_in_a_read_only_session_and_the_session_stays_read_only(): void
    {
        $cacheKey = new AnswerCacheKey('answer-v2', new LlmModel('ollama', 'test-llm'), 'test-model', 0.65, 5);
        $cache = new AnswerCache($cacheKey, ttlSeconds: 60);
        $answer = new CachedAnswer('Call her.', true, [new AskSource('Page', 'https://example.com/')]);

        $cache->save('Who?', $answer);

        $this->assertEquals($answer, $cache->find('Who?'));

        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('read-only transaction');
        DB::table('answer_cache')->delete();
    }
}
