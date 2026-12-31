<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Route;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

final class RequestIdTest extends TestCase
{
    private const string RECEIVED_ID = '4f1c9a0b7d2e4c6f8a1b3c5d7e9f0a2b';

    private const string NEW_ID_PATTERN = '/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/';

    public function test_it_sends_the_received_id_back_with_every_kind_of_answer(): void
    {
        Route::get('/api/failing', fn () => throw new RuntimeException('internal detail'));

        $headers = ['X-Request-Id' => self::RECEIVED_ID];

        $this->get('/api/health', $headers)->assertStatus(200)->assertHeader('X-Request-Id', self::RECEIVED_ID);
        $this->get('/api/unknown', $headers)->assertStatus(404)->assertHeader('X-Request-Id', self::RECEIVED_ID);
        $this->get('/api/failing', $headers)->assertStatus(500)->assertHeader('X-Request-Id', self::RECEIVED_ID);
        $this->postJson('/api/ask', [], $headers)->assertStatus(400)->assertHeader('X-Request-Id', self::RECEIVED_ID);
    }

    /** @return array<string, array{string}> */
    public static function listRefusedIds(): array
    {
        return [
            'empty' => [''],
            'longer than 64 characters' => [str_repeat('a', 65)],
            'with a line break at the end' => ["a\n"],
            'with a quote' => ['a"b'],
        ];
    }

    #[DataProvider('listRefusedIds')]
    public function test_it_makes_a_new_id_when_the_received_one_has_another_form(string $receivedId): void
    {
        $response = $this->get('/api/health', ['X-Request-Id' => $receivedId]);

        $this->assertMatchesRegularExpression(self::NEW_ID_PATTERN, (string) $response->headers->get('X-Request-Id'));
    }

    public function test_it_puts_the_id_into_the_context_that_laravel_adds_to_every_log_line(): void
    {
        $this->get('/api/health', ['X-Request-Id' => self::RECEIVED_ID]);

        $this->assertSame(self::RECEIVED_ID, Context::get('requestId'));
    }
}
