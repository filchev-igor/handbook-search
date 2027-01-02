<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\Embedder;
use App\Contracts\LlmClient;
use App\Data\AnswerText;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\OllamaServer;
use Tests\TestCase;

/** The server answers with the number of the connection that a call came on. */
final class ProviderConnectionsTest extends TestCase
{
    private OllamaServer $server;

    protected function setUp(): void
    {
        parent::setUp();

        Http::allowStrayRequests(['http://127.0.0.1:*']);
        $this->server = new OllamaServer;
        config([
            'embedding.provider' => 'ollama',
            'embedding.ollama_url' => $this->server->url,
            'answer.provider' => 'ollama',
            'answer.ollama_url' => $this->server->url,
        ]);
    }

    protected function tearDown(): void
    {
        $this->server->stop();

        parent::tearDown();
    }

    /** @return array<string, array{mixed, list<int>}> */
    public static function provideSwitch(): array
    {
        return [
            'on: one connection for the search, the answer and the next question' => [true, [1, 1, 1, 1]],
            'off: a new connection for every call' => [false, [1, 2, 3, 4]],
            'off as a text' => ['false', [1, 2, 3, 4]],
        ];
    }

    /** @param list<int> $expectedConnections */
    #[DataProvider('provideSwitch')]
    public function test_the_switch_is(mixed $isShared, array $expectedConnections): void
    {
        config(['provider_connections.is_shared' => $isShared]);

        $connections = [$this->embed(), $this->answer(), $this->embed(), $this->answer()];

        $this->assertSame($expectedConnections, $connections);
    }

    public function test_connections_are_shared_by_default(): void
    {
        $this->assertTrue(config('provider_connections.is_shared'));
    }

    public function test_an_answer_that_nobody_reads_closes_its_connection_and_the_next_call_opens_another(): void
    {
        $this->assertSame(1, $this->embed());
        // answer() stops reading after the first text; this answer would never end.
        $this->assertSame(1, $this->answer('stay silent'));

        $this->assertSame(2, $this->embed());
        $this->assertSame(2, $this->answer());
    }

    public function test_a_connection_that_the_provider_closed_meanwhile_is_replaced_without_an_error(): void
    {
        $this->assertSame(1, $this->embed('close after this'));
        $this->assertSame(2, $this->answer('close after this'));
        $this->assertSame(3, $this->embed());
    }

    /** As in a new request: the container of Laravel makes the client anew. */
    private function embed(string $query = 'question'): ?int
    {
        return $this->app->make(Embedder::class)->embedQuery($query)->inputTokens;
    }

    private function answer(string $question = 'question'): ?int
    {
        $pieces = $this->app->make(LlmClient::class)->streamAnswer('Answer.', $question);
        $connection = null;

        foreach ($pieces as $piece) {
            if ($piece instanceof AnswerText) {
                $connection = (int) $piece->text;
            }

            if ($connection !== null && $question === 'stay silent') {
                break;
            }
        }

        return $connection;
    }
}
