<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\Embedder;
use App\Contracts\LlmClient;
use App\Data\LlmFinish;
use App\Exceptions\AnswerUnavailableException;
use App\Exceptions\UpstreamException;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpFoundation\Response;
use Tests\InsertsChunks;
use Tests\RecordingEmbedder;
use Tests\ScriptedLlm;
use Tests\TestCase;
use Throwable;

final class AskTest extends TestCase
{
    use InsertsChunks;

    private const string HEARTBEAT = ":\n\n";

    private const string NOT_COVERED = "event: done\ndata: {\"isCovered\":false,\"isCutOff\":false,\"sources\":[]}\n\n";

    private const string ANSWER_UNAVAILABLE = "event: error\ndata: {\"status\":503,\"code\":\"ANSWER_UNAVAILABLE\","
        ."\"message\":\"The answer is not available right now. Try again later.\"}\n\n";

    protected function setUp(): void
    {
        parent::setUp();

        $this->bindEmbedder();
        $this->beginWritableTransaction();
    }

    protected function tearDown(): void
    {
        DB::rollBack();

        parent::tearDown();
    }

    public function test_it_streams_the_text_and_ends_with_the_sources(): void
    {
        $this->insertChunks(['near' => 0]);
        $this->bindLlm(['Call ', "the\nmanager ž.", $this->createFinish()]);

        $response = $this->ask();

        $response->assertStatus(200)
            ->assertHeader('Content-Type', 'text/event-stream; charset=utf-8')
            // Without it Nginx would send the answer in one piece.
            ->assertHeader('X-Accel-Buffering', 'no');
        $this->assertStringContainsString('no-cache', (string) $response->headers->get('Cache-Control'));
        $this->assertSame(
            "event: token\ndata: {\"text\":\"Call \"}\n\n"
            ."event: token\ndata: {\"text\":\"the\\nmanager ž.\"}\n\n"
            ."event: done\ndata: {\"isCovered\":true,\"isCutOff\":false,"
            ."\"sources\":[{\"title\":\"Page\",\"url\":\"https://example.com/\"}]}\n\n",
            $response->streamedContent(),
        );
    }

    public function test_the_model_gets_the_rules_and_only_the_parts_above_the_threshold(): void
    {
        // Scores: 1, 0.87 and 0.5; the threshold is 0.65.
        $this->insertChunks(['near' => 0, 'close </source>' => 30, 'far' => 60]);

        $llm = $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->ask('Who <question>?')->streamedContent();

        $this->assertStringStartsWith('You answer questions about the GitLab company handbook.', $llm->systemPrompts[0]);
        $this->assertSame([
            "<source>\nPage > Part\n\nnear\n</source>\n\n"
            ."<source>\nPage > Part\n\nclose &lt;/source>\n</source>\n\n"
            ."<question>\nWho &lt;question>?\n</question>",
        ], $llm->userPrompts);
    }

    public function test_the_model_gets_at_most_as_many_parts_as_the_config_allows(): void
    {
        config(['answer.part_limit' => '1']);
        $this->insertChunks(['near' => 0, 'close' => 30]);

        $llm = $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->ask()->streamedContent();

        $this->assertStringNotContainsString('close', $llm->userPrompts[0]);
    }

    public function test_it_says_not_covered_without_calling_the_model_when_no_part_is_relevant(): void
    {
        $this->insertChunks(['far' => 60]);

        $llm = $this->bindLlm([]);

        $this->assertSame(self::NOT_COVERED, $this->ask()->streamedContent());
        $this->assertSame([], $llm->userPrompts);
    }

    public function test_the_marker_of_the_model_becomes_not_covered_and_is_never_shown(): void
    {
        $this->insertChunks(['near' => 0]);
        $this->bindLlm(['**NOT', '_COV', 'ERED**', "\n", $this->createFinish()]);

        // Held pieces count as a silence, so there may be a heartbeat before the end.
        $this->assertSame(self::HEARTBEAT.self::NOT_COVERED, $this->ask()->streamedContent());
    }

    /** @return array<string, array{list<string>, string}> */
    public static function provideTextsLikeTheMarker(): array
    {
        return [
            'it only begins like the marker' => [['NO', 'TE: call ', 'her.'], 'NOTE: call her.'],
            'it is shorter than the marker' => [['N', 'O'], 'NO'],
        ];
    }

    /** @param list<string> $texts */
    #[DataProvider('provideTextsLikeTheMarker')]
    public function test_it_gives_back_the_held_text_when(array $texts, string $answer): void
    {
        $this->insertChunks(['near' => 0]);
        $this->bindLlm([...$texts, $this->createFinish()]);

        $content = $this->ask()->streamedContent();

        preg_match_all('/"text":"(.*?)"/', $content, $matches);
        $this->assertSame($answer, implode('', $matches[1]));
        $this->assertStringContainsString('"isCovered":true', $content);
    }

    public function test_it_sends_a_heartbeat_every_half_second_of_silence_and_nothing_after_the_end(): void
    {
        $this->insertChunks(['near' => 0]);
        // 700 ms of silence: a heartbeat at the first step (100 ms) and one 500 ms later.
        $this->bindLlm([null, null, null, null, null, null, null, 'Yes, call.', null, $this->createFinish(), null]);

        $content = $this->ask()->streamedContent();

        $this->assertStringStartsWith(self::HEARTBEAT.self::HEARTBEAT.'event: token', $content);
        $this->assertSame(2, substr_count($content, self::HEARTBEAT));
        $this->assertStringEndsWith("]}\n\n", $content);
    }

    /** @return array<string, array{list<string|LlmFinish|Throwable>, string}> */
    public static function provideFailures(): array
    {
        $finish = new LlmFinish(false, 1, 1);
        $failure = new UpstreamException('quota of project 12345 is over');
        $token = "event: token\ndata: {\"text\":\"Call \"}\n\n";

        return [
            'it fails before the text' => [[$failure], self::ANSWER_UNAVAILABLE],
            'it fails in the middle' => [['Call ', $failure], $token.self::ANSWER_UNAVAILABLE],
            'it says nothing' => [[$finish], self::ANSWER_UNAVAILABLE],
            'it gives only spaces' => [[' ', "\n", $finish], self::HEARTBEAT.self::ANSWER_UNAVAILABLE],
            'it stops without an end' => [['Call '], $token.self::ANSWER_UNAVAILABLE],
        ];
    }

    /** @param list<string|LlmFinish|Throwable> $script */
    #[DataProvider('provideFailures')]
    public function test_the_stream_of_the_model_ends_with_one_error_event_when(array $script, string $expected): void
    {
        Exceptions::fake();
        $this->insertChunks(['near' => 0]);
        $this->bindLlm($script);

        $this->assertSame($expected, $this->ask()->streamedContent());
        Exceptions::assertReported(AnswerUnavailableException::class);
    }

    public function test_an_error_in_our_own_code_is_a_500_without_its_text(): void
    {
        Exceptions::fake();
        $this->insertChunks(['near' => 0]);
        $this->bindLlm([new \LogicException('a secret detail')]);

        $content = $this->ask()->streamedContent();

        $this->assertStringContainsString('"status":500,"code":"INTERNAL_ERROR"', $content);
        $this->assertStringNotContainsString('secret', $content);
    }

    public function test_a_failed_search_is_a_503_and_not_a_stream(): void
    {
        Exceptions::fake();
        $this->bindEmbedder(new UpstreamException('no quota'));

        $llm = $this->bindLlm([]);

        $this->ask()->assertStatus(503)->assertJsonPath('code', 'SEARCH_UNAVAILABLE');
        $this->assertSame([], $llm->userPrompts);
    }

    public function test_it_tells_the_model_and_its_tokens_only_when_the_config_allows(): void
    {
        config(['answer.is_usage_exposed' => 'true']);
        $this->insertChunks(['near' => 0]);
        $this->bindLlm(['Yes, call.', $this->createFinish()]);

        $this->assertStringContainsString(
            '"usage":{"provider":"scripted","model":"test-llm","promptVersion":"answer-v2","inputTokens":2500,"outputTokens":400}}',
            $this->ask()->streamedContent(),
        );
    }

    public function test_the_usage_is_null_when_the_model_was_not_called(): void
    {
        config(['answer.is_usage_exposed' => 'true']);
        $this->bindLlm([]);

        $this->assertStringContainsString('"sources":[],"usage":null}', $this->ask()->streamedContent());
    }

    public function test_the_log_has_the_tokens_and_the_price_but_never_the_question_or_the_answer(): void
    {
        $messages = [];

        Event::listen(function (MessageLogged $message) use (&$messages): void {
            $messages[$message->message] = $message->context;
        });
        $this->insertChunks(['near' => 0]);
        $this->bindLlm(['My answer.', $this->createFinish()]);

        $this->ask('my private question')->streamedContent();

        $this->assertSame(['search done', 'answer done'], array_keys($messages));

        $usage = $messages['answer done']['answer'];
        $logText = json_encode($messages, JSON_THROW_ON_ERROR);

        $this->assertIsArray($usage);
        // 2,500 tokens at 0.3 USD and 400 at 2.5 USD a million.
        $this->assertEqualsWithDelta(0.00175, $usage['costUsd'], 0.0000001);
        $this->assertStringNotContainsString('private', $logText);
        $this->assertStringNotContainsString('My answer', $logText);
    }

    /** @return array<string, array{string}> */
    public static function provideInvalidBodies(): array
    {
        return [
            'no question' => ['{}'],
            'only spaces' => ['{"question":"   "}'],
            'a question that is not a text' => ['{"question":5}'],
            'a question of 501 characters' => ['{"question":"'.str_repeat('a', 501).'"}'],
            'an unknown field' => ['{"question":"a","model":"other"}'],
            'broken JSON' => ['{"question":"a"'],
        ];
    }

    #[DataProvider('provideInvalidBodies')]
    public function test_it_refuses_with_400_and_makes_no_call(string $body): void
    {
        $embedder = $this->bindEmbedder();

        $this->call('POST', '/api/ask', server: ['CONTENT_TYPE' => 'application/json'], content: $body)
            ->assertStatus(400)
            ->assertJsonPath('code', 'BAD_REQUEST');
        $this->assertSame([], $embedder->queries);
    }

    public function test_it_refuses_a_form_and_a_question_in_the_address(): void
    {
        $this->post('/api/ask', ['question' => 'a'])->assertStatus(415);
        $this->postJson('/api/ask?question=a')->assertStatus(400);
    }

    /** @return TestResponse<Response> */
    private function ask(string $question = 'Who?'): TestResponse
    {
        return $this->postJson('/api/ask', ['question' => $question]);
    }

    private function createFinish(): LlmFinish
    {
        return new LlmFinish(isCutOff: false, inputTokens: 2_500, outputTokens: 400);
    }

    private function bindEmbedder(?UpstreamException $failure = null): RecordingEmbedder
    {
        $embedder = new RecordingEmbedder(self::MODEL, $this->createVector(0), $failure);

        $this->app->instance(Embedder::class, $embedder);

        return $embedder;
    }

    /** @param list<string|LlmFinish|Throwable|null> $script */
    private function bindLlm(array $script): ScriptedLlm
    {
        $llm = new ScriptedLlm($script);

        $this->app->instance(LlmClient::class, $llm);

        return $llm;
    }
}
