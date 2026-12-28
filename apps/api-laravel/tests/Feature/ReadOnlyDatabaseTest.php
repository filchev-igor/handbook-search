<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

final class ReadOnlyDatabaseTest extends TestCase
{
    public function test_postgresql_refuses_a_write_of_this_app(): void
    {
        $this->expectException(QueryException::class);
        $this->expectExceptionMessage('read-only transaction');

        DB::update('UPDATE documents SET title = title');
    }
}
