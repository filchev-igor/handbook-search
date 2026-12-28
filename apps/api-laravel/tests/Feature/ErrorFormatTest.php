<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Tests\TestCase;

final class ErrorFormatTest extends TestCase
{
    private const array NOT_FOUND_BODY = [
        'status' => 404,
        'code' => 'NOT_FOUND',
        'message' => 'This route does not exist.',
    ];

    public function test_it_answers_an_unknown_route_with_404_in_the_error_format(): void
    {
        $this->get('/api/unknown')->assertStatus(404)->assertExactJson(self::NOT_FOUND_BODY);
        $this->get('/')->assertStatus(404)->assertExactJson(self::NOT_FOUND_BODY);
    }

    public function test_it_answers_a_wrong_method_with_404_as_api_node_does(): void
    {
        $this->post('/api/health')->assertStatus(404)->assertExactJson(self::NOT_FOUND_BODY);
    }

    public function test_it_turns_an_exception_into_a_500_without_its_message(): void
    {
        Route::get('/api/failing', fn () => throw new RuntimeException('internal detail: secret-password'));

        $response = $this->get('/api/failing');

        $response->assertStatus(500)->assertExactJson([
            'status' => 500,
            'code' => 'INTERNAL_ERROR',
            'message' => 'Something went wrong on the server.',
        ]);
    }

    public function test_it_answers_400_and_not_422_when_the_validation_fails(): void
    {
        Route::get('/api/invalid', fn () => throw ValidationException::withMessages(['question' => 'is missing']));

        $response = $this->get('/api/invalid');

        $response->assertStatus(400)->assertExactJson([
            'status' => 400,
            'code' => 'BAD_REQUEST',
            'message' => 'The request is not valid.',
        ]);
    }

    public function test_it_gives_other_websites_no_access(): void
    {
        $response = $this->get('/api/health', ['Origin' => 'https://example.com']);

        $response->assertHeaderMissing('Access-Control-Allow-Origin');
    }
}
