<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\LlmClient;
use App\Data\AnswerText;
use App\Data\LlmFinish;
use App\Exceptions\UpstreamException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

final class LlmClientTest extends TestCase
{
    private const string API_KEY = 'secret-key';

    private const string SYSTEM_PROMPT = 'Rules';

    private const string USER_PROMPT = "<question>\nWho?\n</question>";

    private const array GEMINI_TEXT_EVENTS = [
        ['event_type' => 'interaction.created', 'interaction' => ['status' => 'in_progress']],
        ['event_type' => 'step.start', 'index' => 0, 'step' => ['type' => 'thought']],
        ['event_type' => 'step.delta', 'index' => 0, 'delta' => ['type' => 'thought_signature', 'signature' => 'abc']],
        ['event_type' => 'step.delta', 'index' => 1, 'delta' => ['type' => 'text', 'text' => 'The ']],
        ['event_type' => 'step.delta', 'index' => 1, 'delta' => ['type' => 'text', 'text' => 'manager.']],
    ];

    private const array OLLAMA_TEXT_EVENTS = [
        ['message' => ['role' => 'assistant', 'content' => 'The ']],
        ['message' => ['role' => 'assistant', 'content' => 'manager.']],
    ];

    public function test_gemini_gives_the_text_without_thinking_and_counts_thinking_as_output(): void
    {
        $this->fakeGemini([...self::GEMINI_TEXT_EVENTS, $this->createGeminiEnd('completed')]);

        $this->assertEquals(
            [new AnswerText('The '), new AnswerText('manager.'), new LlmFinish(false, 11, 335)],
            $this->readAnswer('gemini'),
        );
    }

    public function test_gemini_gets_the_request_of_api_node_with_the_key_only_in_the_header(): void
    {
        $this->fakeGemini([$this->createGeminiEnd('completed')]);

        $this->readAnswer('gemini');

        Http::assertSent(function (Request $request): bool {
            $this->assertSame('https://generativelanguage.googleapis.com/v1beta/interactions', $request->url());
            $this->assertSame([self::API_KEY], $request->header('x-goog-api-key'));
            $this->assertSame([
                'model' => 'gemini-3.5-flash-lite',
                'system_instruction' => self::SYSTEM_PROMPT,
                'input' => self::USER_PROMPT,
                'stream' => true,
                'store' => false,
                'generation_config' => ['max_output_tokens' => 2_048, 'thinking_level' => 'minimal'],
            ], $request->data());

            return true;
        });
    }

    public function test_gemini_says_that_the_answer_hit_the_token_limit(): void
    {
        $this->fakeGemini([$this->createGeminiEnd('incomplete')]);

        $this->assertEquals([new LlmFinish(true, 11, 335)], $this->readAnswer('gemini'));
    }

    public function test_ollama_gives_the_text_and_the_tokens(): void
    {
        $end = ['message' => ['content' => ''], 'done' => true, 'done_reason' => 'stop', 'prompt_eval_count' => 9, 'eval_count' => 3];

        $this->fakeOllama([...self::OLLAMA_TEXT_EVENTS, $end]);

        $this->assertEquals(
            [new AnswerText('The '), new AnswerText('manager.'), new LlmFinish(false, 9, 3)],
            $this->readAnswer('ollama'),
        );
    }

    public function test_ollama_gets_the_request_of_api_node(): void
    {
        $this->fakeOllama([['done' => true, 'done_reason' => 'length']]);

        $this->assertEquals([new LlmFinish(true, null, null)], $this->readAnswer('ollama'));
        Http::assertSent(function (Request $request): bool {
            $this->assertSame('http://ollama:11434/api/chat', $request->url());
            $this->assertSame([
                'model' => 'qwen3.5:4b',
                'messages' => [
                    ['role' => 'system', 'content' => self::SYSTEM_PROMPT],
                    ['role' => 'user', 'content' => self::USER_PROMPT],
                ],
                'stream' => true,
                'think' => false,
                'options' => ['num_ctx' => 8_192, 'num_predict' => 2_048],
            ], $request->data());

            return true;
        });
    }

    /** @return array<string, array{string, list<array<string, mixed>>, string}> */
    public static function provideFailures(): array
    {
        $geminiError = ['event_type' => 'error', 'error' => ['message' => 'Deadline expired']];
        $geminiFailedEnd = ['event_type' => 'interaction.completed', 'interaction' => ['status' => 'failed']];

        return [
            'an error of Gemini' => ['gemini', [...self::GEMINI_TEXT_EVENTS, $geminiError], 'Deadline expired'],
            'another status of Gemini' => ['gemini', [...self::GEMINI_TEXT_EVENTS, $geminiFailedEnd], 'failed'],
            'a stream of Gemini without an end' => ['gemini', self::GEMINI_TEXT_EVENTS, 'ended before'],
            'an error of Ollama' => ['ollama', [...self::OLLAMA_TEXT_EVENTS, ['error' => 'no memory']], 'no memory'],
            'a stream of Ollama without an end' => ['ollama', self::OLLAMA_TEXT_EVENTS, 'ended before'],
        ];
    }

    /** @param list<array<string, mixed>> $events */
    #[DataProvider('provideFailures')]
    public function test_it_fails_after(string $provider, array $events, string $reason): void
    {
        match ($provider) {
            'gemini' => $this->fakeGemini($events),
            default => $this->fakeOllama($events),
        };

        $this->expectException(UpstreamException::class);
        $this->expectExceptionMessage($reason);

        $this->readAnswer($provider);
    }

    public function test_it_fails_when_an_event_is_not_json(): void
    {
        Http::fake(['*' => Http::response("<html></html>\n")]);

        $this->expectException(UpstreamException::class);
        $this->expectExceptionMessage('not a JSON object');

        $this->readAnswer('ollama');
    }

    public function test_the_fake_gives_the_answer_of_api_node(): void
    {
        Sleep::fake();

        $answer = $this->readAnswer('fake');

        $this->assertEquals(new AnswerText('The support '), $answer[0]);
        $this->assertEquals(new LlmFinish(false, 0, 0), array_last($answer));
        $this->assertCount(6, $answer);
    }

    /** @param list<array<string, mixed>> $events */
    private function fakeGemini(array $events): void
    {
        $messages = array_map(
            fn (array $event): string => 'data: '.json_encode($event, JSON_THROW_ON_ERROR)."\n\n",
            $events,
        );

        Http::fake(['*' => Http::response(implode('', $messages))]);
    }

    /** @param list<array<string, mixed>> $events */
    private function fakeOllama(array $events): void
    {
        $lines = array_map(fn (array $event): string => json_encode($event, JSON_THROW_ON_ERROR)."\n", $events);

        Http::fake(['*' => Http::response(implode('', $lines))]);
    }

    /** @return array<string, mixed> */
    private function createGeminiEnd(string $status): array
    {
        $usage = ['total_input_tokens' => 11, 'total_output_tokens' => 90, 'total_thought_tokens' => 245];

        return ['event_type' => 'interaction.completed', 'interaction' => ['status' => $status, 'usage' => $usage]];
    }

    /**
     * The events without the nulls of a silence.
     *
     * @return list<AnswerText|LlmFinish>
     */
    private function readAnswer(string $provider): array
    {
        config([
            'answer.provider' => $provider,
            'answer.gemini_api_key' => self::API_KEY,
            'answer.ollama_url' => 'http://ollama:11434',
        ]);

        $events = app(LlmClient::class)->streamAnswer(self::SYSTEM_PROMPT, self::USER_PROMPT);

        return array_values(array_filter(iterator_to_array($events, preserve_keys: false)));
    }
}
