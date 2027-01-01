<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\Embedder;
use App\Contracts\LlmClient;
use App\Data\LlmFinish;
use App\Exceptions\UpstreamException;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\InsertsChunks;
use Tests\RecordingEmbedder;
use Tests\ScriptedLlm;
use Tests\TestCase;
use Throwable;

final class AnswerCacheTest extends TestCase
{
    use InsertsChunks;

    private const string DONE = "event: done\ndata: {\"isCovered\":true,\"isCutOff\":false,"
        ."\"sources\":[{\"title\":\"Page\",\"url\":\"https://example.com/\"}]}\n\n";

    private RecordingEmbedder $embedder;

    protected function setUp(): void
    {
        parent::setUp();

        // The names of real providers turn the cache on; the objects below stand in for them, so nobody is called.
        config(['answer.provider' => 'ollama', 'embedding.provider' => 'ollama']);
        $this->embedder = new RecordingEmbedder(self::MODEL, $this->createVector(0));
        $this->app->instance(Embedder::class, $this->embedder);
        $this->beginWritableTransaction();
        $this->insertChunks(['near' => 0]);
    }

    protected function tearDown(): void
    {
        DB::rollBack();

        parent::tearDown();
    }

    public function test_the_same_question_gets_the_stored_answer_without_any_call(): void
    {
        $llm = $this->bindLlm(['Call ', "the\nmanager ž.", $this->createFinish()]);

        $this->ask('Who?');

        $this->assertSame("event: token\ndata: {\"text\":\"Call the\\nmanager ž.\"}\n\n".self::DONE, $this->ask('who?'));
        $this->assertCount(1, $llm->userPrompts);
        $this->assertSame(['Who?'], $this->embedder->queries);
    }

    public function test_not_covered_is_stored_too(): void
    {
        $llm = $this->bindLlm(['NOT_COVERED', $this->createFinish()]);

        $this->ask();

        $this->assertSame("event: done\ndata: {\"isCovered\":false,\"isCutOff\":false,\"sources\":[]}\n\n", $this->ask());
        $this->assertCount(1, $llm->userPrompts);
    }

    /** @return array<string, array{list<string|LlmFinish|Throwable>}> */
    public static function provideUnfinishedAnswers(): array
    {
        return [
            'it was cut off' => [['Call ', new LlmFinish(isCutOff: true, inputTokens: 1, outputTokens: 1)]],
            'it failed in the middle' => [['Call ', new UpstreamException('quota')]],
        ];
    }

    /** @param list<string|LlmFinish|Throwable> $script */
    #[DataProvider('provideUnfinishedAnswers')]
    public function test_an_answer_is_not_stored_when(array $script): void
    {
        Exceptions::fake();
        $this->bindLlm($script);

        $this->ask();

        $this->assertSame(0, DB::table('answer_cache')->count());
    }

    public function test_an_answer_is_found_just_before_its_end_and_not_after_it(): void
    {
        $llm = $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->ask();
        $this->moveExpiry('1 second');
        $this->ask();
        $this->assertCount(1, $llm->userPrompts);

        // now() stands still inside the transaction of the test, so this is the very end.
        $this->moveExpiry('0 seconds');
        $this->ask();
        $this->assertCount(2, $llm->userPrompts);
    }

    public function test_it_is_kept_for_the_time_of_the_config_and_expired_rows_go(): void
    {
        $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->ask('Old question?');
        $this->moveExpiry('-1 second');
        config(['answer.cache_ttl_seconds' => '90']);
        $this->ask('New question?');

        $times = DB::select('SELECT extract(epoch FROM expires_at - now())::int AS seconds FROM answer_cache');

        $this->assertEquals([(object) ['seconds' => 90]], $times);
    }

    /** @return array<string, array{array<string, string>}> */
    public static function provideSettingsWithoutCache(): array
    {
        return [
            'the time is 0' => [['answer.cache_ttl_seconds' => '0']],
            'the evals ask for the usage' => [['answer.is_usage_exposed' => 'true']],
            'the model is a fake' => [['answer.provider' => 'fake']],
            'the embedder is a fake' => [['embedding.provider' => 'fake']],
        ];
    }

    /** @param array<string, string> $settings */
    #[DataProvider('provideSettingsWithoutCache')]
    public function test_it_is_off_when(array $settings): void
    {
        config($settings);
        $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->ask();

        $this->assertSame(0, DB::table('answer_cache')->count());
    }

    public function test_a_row_of_another_form_costs_a_call_and_not_the_answer(): void
    {
        $llm = $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->ask();
        DB::table('answer_cache')->update(['sources' => '[{"name":"Page"}]']);

        $this->assertStringEndsWith(self::DONE, $this->ask());
        $this->assertCount(2, $llm->userPrompts);
    }

    public function test_a_refused_write_keeps_the_answer_and_logs_only_the_code(): void
    {
        $messages = [];

        Event::listen(function (MessageLogged $message) use (&$messages): void {
            $messages[$message->message] = $message->context;
        });
        DB::statement("ALTER TABLE answer_cache ADD CONSTRAINT refuse_all CHECK (answer = 'never')");
        $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->assertStringEndsWith(self::DONE, $this->ask());
        // 23514: check_violation.
        $this->assertSame(['errorCode' => '23514'], $messages['answer cache not written']);
    }

    private function ask(string $question = 'Who?'): string
    {
        return $this->postJson('/api/ask', ['question' => $question])->streamedContent();
    }

    private function moveExpiry(string $interval): void
    {
        DB::update('UPDATE answer_cache SET expires_at = now() + ?::interval', [$interval]);
    }

    private function createFinish(): LlmFinish
    {
        return new LlmFinish(isCutOff: false, inputTokens: 2_500, outputTokens: 400);
    }

    /** @param list<string|LlmFinish|Throwable|null> $script */
    private function bindLlm(array $script): ScriptedLlm
    {
        $llm = new ScriptedLlm($script);

        $this->app->instance(LlmClient::class, $llm);

        return $llm;
    }
}
