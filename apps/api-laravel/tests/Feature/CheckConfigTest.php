<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Support\Facades\Artisan;
use PHPUnit\Framework\Attributes\DataProvider;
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

    public function test_it_needs_the_key_also_when_gemini_only_writes_the_answers(): void
    {
        config(['embedding.provider' => 'ollama', 'answer.provider' => 'gemini']);

        $this->assertSame(1, Artisan::call('handbook:check-config'));
        $this->assertStringContainsString('missing: GEMINI_API_KEY', Artisan::output());
    }

    /** @return array<string, array{string, mixed, string}> */
    public static function provideWrongAnswerSettings(): array
    {
        return [
            // api-node has it, Laravel does not.
            'the provider claude' => ['provider', 'claude', 'LLM_PROVIDER must be one of: gemini, ollama, fake'],
            'a threshold of 0' => ['relevance_threshold', '0', 'RELEVANCE_THRESHOLD must be'],
            'a threshold above 1' => ['relevance_threshold', '1.1', 'RELEVANCE_THRESHOLD must be'],
            'a threshold as a word' => ['relevance_threshold', 'high', 'RELEVANCE_THRESHOLD must be'],
            'no part' => ['part_limit', '0', 'ANSWER_PART_LIMIT must be'],
            '21 parts' => ['part_limit', '21', 'ANSWER_PART_LIMIT must be'],
            'half a part' => ['part_limit', '2.5', 'ANSWER_PART_LIMIT must be'],
            'a cache time below 0' => ['cache_ttl_seconds', '-1', 'ANSWER_CACHE_TTL_SECONDS must be'],
            'a cache time in milliseconds' => ['cache_ttl_seconds', '86400000', 'ANSWER_CACHE_TTL_SECONDS must be'],
            'an unclear switch' => ['is_usage_exposed', 'maybe', 'EXPOSE_USAGE must be'],
        ];
    }

    #[DataProvider('provideWrongAnswerSettings')]
    public function test_it_refuses(string $setting, mixed $value, string $problem): void
    {
        config(["answer.{$setting}" => $value]);

        $exitCode = Artisan::call('handbook:check-config');

        $this->assertSame(1, $exitCode);
        $this->assertStringContainsString($problem, Artisan::output());
    }

    public function test_it_refuses_an_unclear_switch_of_the_shared_connections(): void
    {
        config(['provider_connections.is_shared' => 'maybe']);

        $this->assertSame(1, Artisan::call('handbook:check-config'));
        $this->assertStringContainsString('SHARE_PROVIDER_CONNECTIONS must be true or false', Artisan::output());
    }

    /** @return array<string, array{string, string}> */
    public static function provideProviderSettings(): array
    {
        return [
            'vectors' => ['embedding.provider', 'EMBEDDING_PROVIDER'],
            'answers' => ['answer.provider', 'LLM_PROVIDER'],
        ];
    }

    #[DataProvider('provideProviderSettings')]
    public function test_it_refuses_a_fake_on_the_main_database_for(string $setting, string $name): void
    {
        config(['embedding.provider' => 'ollama', 'answer.provider' => 'ollama', $setting => 'fake']);
        config(['database.connections.pgsql.database' => 'handbook']);

        $exitCode = Artisan::call('handbook:check-config');

        $this->assertSame(1, $exitCode);
        $this->assertStringContainsString("{$name}=fake works only with a database", Artisan::output());
    }
}
