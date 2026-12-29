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

    public function test_it_needs_the_key_only_when_gemini_makes_the_vectors(): void
    {
        config(['embedding.provider' => 'ollama']);
        $this->assertSame(0, Artisan::call('handbook:check-config'));

        config(['embedding.provider' => 'gemini']);
        $this->assertSame(1, Artisan::call('handbook:check-config'));
        $this->assertStringContainsString('missing: GEMINI_API_KEY', Artisan::output());
    }

    public function test_it_names_a_wrong_provider_and_a_wrong_text_format(): void
    {
        config(['embedding.provider' => 'other', 'embedding.text_format' => 'other']);

        $exitCode = Artisan::call('handbook:check-config');
        $output = Artisan::output();

        $this->assertSame(1, $exitCode);
        $this->assertStringContainsString('EMBEDDING_PROVIDER must be one of: gemini, ollama, fake', $output);
        $this->assertStringContainsString('EMBEDDING_TEXT_FORMAT must be one of: heading-content, content', $output);
    }

    public function test_it_refuses_the_fake_provider_on_the_main_database(): void
    {
        config(['embedding.provider' => 'fake', 'database.connections.pgsql.database' => 'handbook']);

        $exitCode = Artisan::call('handbook:check-config');

        $this->assertSame(1, $exitCode);
        $this->assertStringContainsString('EMBEDDING_PROVIDER=fake works only with a database', Artisan::output());
    }
}
