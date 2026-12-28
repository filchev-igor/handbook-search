<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

final class CheckConfigTest extends TestCase
{
    public function test_it_succeeds_when_every_setting_is_there(): void
    {
        $exitCode = Artisan::call('handbook:check-config');

        $this->assertSame(0, $exitCode);
    }

    public function test_it_fails_and_names_every_missing_setting(): void
    {
        config(['database.connections.pgsql.host' => null, 'database.connections.pgsql.password' => '']);

        $exitCode = Artisan::call('handbook:check-config');

        $this->assertSame(1, $exitCode);
        $this->assertStringContainsString('missing: DB_HOST, DB_PASSWORD', Artisan::output());
    }
}
