<?php

declare(strict_types=1);

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Http;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    /** A second guard after phpunit.xml: a test must never reach the main database with its paid vectors. */
    protected function setUp(): void
    {
        parent::setUp();

        $database = config()->string('database.connections.pgsql.database');

        if (! str_ends_with($database, '_test')) {
            throw new RuntimeException("The tests need a database whose name ends with _test, not {$database}");
        }

        // A call that a test did not fake fails instead of going to a real (paid) provider.
        Http::preventStrayRequests();
    }
}
