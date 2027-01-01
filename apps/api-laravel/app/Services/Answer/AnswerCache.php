<?php

declare(strict_types=1);

namespace App\Services\Answer;

use App\Data\AskSource;
use App\Data\CachedAnswer;
use Illuminate\Support\Facades\DB;
use UnexpectedValueException;

/**
 * Finished answers in the table answer_cache, shared with api-node (answer-cache.ts).
 * The time comes from PostgreSQL in every query, so both backends go by one clock.
 */
final readonly class AnswerCache
{
    private const string FIND_SQL = <<<'SQL'
        SELECT answer, is_covered, sources
        FROM answer_cache
        WHERE cache_key = ? AND expires_at > now()
        SQL;

    private const string DELETE_EXPIRED_SQL = 'DELETE FROM answer_cache WHERE expires_at <= now()';

    /** Two people asked the same at the same time: the later answer stays. */
    private const string SAVE_SQL = <<<'SQL'
        INSERT INTO answer_cache (cache_key, answer, is_covered, sources, expires_at)
        VALUES (?, ?, ?, ?, now() + make_interval(secs => ?))
        ON CONFLICT (cache_key) DO UPDATE SET
          answer = excluded.answer,
          is_covered = excluded.is_covered,
          sources = excluded.sources,
          expires_at = excluded.expires_at
        SQL;

    public function __construct(
        private AnswerCacheKey $cacheKey,
        private int $ttlSeconds,
    ) {}

    /** Null when there is no answer or its time is over. */
    public function find(string $question): ?CachedAnswer
    {
        /** @var object{answer: string, is_covered: bool, sources: string}|null $row */
        $row = DB::selectOne(self::FIND_SQL, [$this->cacheKey->build($question)]);

        if ($row === null) {
            return null;
        }

        return new CachedAnswer($row->answer, $row->is_covered, $this->parseSources($row->sources));
    }

    public function save(string $question, CachedAnswer $answer): void
    {
        $sourcesJson = json_encode($answer->sources, JSON_THROW_ON_ERROR);
        $values = [$this->cacheKey->build($question), $answer->text, $answer->isCovered, $sourcesJson, $this->ttlSeconds];

        DB::transaction(function () use ($values): void {
            // The connection is read only (PGOPTIONS); this allows writes in this one transaction.
            DB::statement('SET TRANSACTION READ WRITE');
            // The cleanup goes with a write: no separate job, and the table cannot grow without one.
            DB::delete(self::DELETE_EXPIRED_SQL);
            DB::insert(self::SAVE_SQL, $values);
        });
    }

    /**
     * api-node may have written the row, so it is checked like any text from outside.
     *
     * @return list<AskSource>
     */
    private function parseSources(string $sourcesJson): array
    {
        $rawSources = json_decode($sourcesJson, associative: true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($rawSources)) {
            throw new UnexpectedValueException('The sources of a cached answer are not a list');
        }

        return array_map($this->parseSource(...), array_values($rawSources));
    }

    private function parseSource(mixed $rawSource): AskSource
    {
        $title = is_array($rawSource) ? ($rawSource['title'] ?? null) : null;
        $url = is_array($rawSource) ? ($rawSource['url'] ?? null) : null;

        if (! is_string($title) || ! is_string($url)) {
            throw new UnexpectedValueException('A source of a cached answer has no title or no url');
        }

        return new AskSource($title, $url);
    }
}
