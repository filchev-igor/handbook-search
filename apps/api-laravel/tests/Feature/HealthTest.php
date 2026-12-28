<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class HealthTest extends TestCase
{
    public function test_it_answers_200_with_the_database_up_when_the_database_works(): void
    {
        $response = $this->get('/api/health');

        $response->assertStatus(200)->assertExactJson(['status' => 'ok', 'database' => 'up']);
    }

    public function test_it_answers_503_with_the_database_down_when_the_database_does_not_answer(): void
    {
        $this->breakDatabaseConnection();

        $response = $this->get('/api/health');

        $response->assertStatus(503)->assertExactJson(['status' => 'error', 'database' => 'down']);
    }

    private function breakDatabaseConnection(): void
    {
        // Nothing listens on port 1.
        config(['database.connections.pgsql.host' => '127.0.0.1', 'database.connections.pgsql.port' => '1']);
        DB::purge();
    }
}
