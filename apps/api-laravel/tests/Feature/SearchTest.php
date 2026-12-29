<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Contracts\Embedder;
use App\Exceptions\SearchUnavailableException;
use App\Exceptions\UpstreamException;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpFoundation\Response;
use Tests\RecordingEmbedder;
use Tests\TestCase;

final class SearchTest extends TestCase
{
    private const int VECTOR_SIZE = 768;

    private const string MODEL = 'php-test-model';

    private const string PAGE_URL = 'https://example.com/';

    private const array INVALID_REQUEST_BODY = [
        'status' => 400,
        'code' => 'BAD_REQUEST',
        'message' => 'The request is not valid.',
    ];

    private RecordingEmbedder $embedder;

    /** The rows live only inside a transaction that is rolled back, so nothing stays in the database. */
    protected function setUp(): void
    {
        parent::setUp();

        $this->embedder = $this->bindEmbedder();

        DB::beginTransaction();
        // The connection is read only (PGOPTIONS); this allows writes in this one transaction.
        DB::statement('SET TRANSACTION READ WRITE');
    }

    protected function tearDown(): void
    {
        DB::rollBack();

        parent::tearDown();
    }

    public function test_the_results_go_by_score_and_not_by_id(): void
    {
        // The ids grow in this order, the scores do not.
        $this->insertChunks(['far' => 90, 'near' => 0, 'middle' => 60, 'close' => 30]);

        $response = $this->search(['query' => 'q']);

        $response->assertStatus(200);
        $this->assertSame(['near', 'close', 'middle', 'far'], $response->json('results.*.content'));
        $this->assertEqualsWithDelta([1.0, cos(deg2rad(30)), 0.5, 0.0], $response->json('results.*.score'), 0.0001);
    }

    public function test_a_result_has_exactly_the_fields_of_the_contract(): void
    {
        $this->insertChunks(['near' => 0]);

        $response = $this->search(['query' => 'q']);

        $response->assertExactJson(['results' => [[
            'title' => 'Page',
            'url' => self::PAGE_URL,
            'headingPath' => 'Page > Part',
            'content' => 'near',
            'score' => 1,
        ]]]);
    }

    public function test_it_never_returns_chunks_of_another_model_or_without_a_vector(): void
    {
        $this->insertChunks(['other model' => 0], 'php-other-model');
        $this->insertChunks(['no vector' => null], null);
        $this->insertChunks(['far' => 90]);

        $response = $this->search(['query' => 'q']);

        $this->assertSame(['far'], $response->json('results.*.content'));
    }

    public function test_an_empty_list_means_that_no_vector_of_the_model_exists(): void
    {
        $this->search(['query' => 'q'])->assertStatus(200)->assertExactJson(['results' => []]);
    }

    public function test_it_returns_5_results_by_default_and_as_many_as_asked(): void
    {
        $this->insertChunks(['a' => 0, 'b' => 10, 'c' => 20, 'd' => 30, 'e' => 40, 'f' => 50]);

        $this->search(['query' => 'q'])->assertJsonCount(5, 'results');
        $this->search(['query' => 'q', 'limit' => 2])->assertJsonCount(2, 'results');
        $this->search(['query' => 'q', 'limit' => 20])->assertJsonCount(6, 'results');
    }

    public function test_it_trims_the_query_and_accepts_500_characters(): void
    {
        // Two bytes each: the limit counts characters.
        $longestQuery = str_repeat('ž', 500);

        $this->search(['query' => "  {$longestQuery}  "])->assertStatus(200);

        $this->assertSame([$longestQuery], $this->embedder->queries);
    }

    /** @return array<string, array{string}> */
    public static function provideInvalidBodies(): array
    {
        return [
            'no query' => ['{}'],
            'only spaces' => ['{"query":"   "}'],
            'a query that is not a text' => ['{"query":5}'],
            'a query of 501 characters' => ['{"query":"'.str_repeat('a', 501).'"}'],
            'a limit of 0' => ['{"query":"a","limit":0}'],
            'a limit of 21' => ['{"query":"a","limit":21}'],
            'a limit as text' => ['{"query":"a","limit":"5"}'],
            'a limit of null' => ['{"query":"a","limit":null}'],
            'an unknown field' => ['{"query":"a","model":"other"}'],
            'a list' => ['[{"query":"a"}]'],
            'broken JSON' => ['{"query":"a"'],
            'an empty body' => [''],
        ];
    }

    #[DataProvider('provideInvalidBodies')]
    public function test_it_refuses_with_400_and_does_not_search(string $body): void
    {
        $response = $this->sendBody($body, 'application/json');

        $response->assertStatus(400)->assertExactJson(self::INVALID_REQUEST_BODY);
        $this->assertSame([], $this->embedder->queries);
    }

    public function test_it_does_not_read_the_query_from_the_address(): void
    {
        $this->postJson('/api/search?query=a')->assertStatus(400);
    }

    /** @return array<string, array{string}> */
    public static function provideForeignContentTypes(): array
    {
        return [
            'plain text' => ['text/plain'],
            // isJson() of Laravel looks for "/json" anywhere in the header, and a website may send this type.
            'plain text with /json in a parameter' => ['text/plain; x=/json'],
            'a form' => ['application/x-www-form-urlencoded'],
            'a form with files' => ['multipart/form-data; boundary=a'],
            'another JSON type' => ['application/vnd.api+json'],
            'no type' => [''],
        ];
    }

    #[DataProvider('provideForeignContentTypes')]
    public function test_it_refuses_with_415_and_does_not_search(string $contentType): void
    {
        $response = $this->sendBody('{"query":"a"}', $contentType);

        $response->assertStatus(415)->assertExactJson([...self::INVALID_REQUEST_BODY, 'status' => 415]);
        $this->assertSame([], $this->embedder->queries);
    }

    public function test_it_does_not_read_the_fields_of_a_form(): void
    {
        $this->post('/api/search', ['query' => 'a'])->assertStatus(415);
    }

    public function test_it_accepts_json_with_a_charset(): void
    {
        $this->sendBody('{"query":"a"}', 'Application/JSON; charset=utf-8')->assertStatus(200);
    }

    public function test_it_answers_503_when_the_provider_fails_and_the_reason_goes_only_to_the_log(): void
    {
        Exceptions::fake();
        $this->bindEmbedder(new UpstreamException('quota of project 12345 is over'));

        $this->search(['query' => 'q'])->assertStatus(503)->assertExactJson([
            'status' => 503,
            'code' => 'SEARCH_UNAVAILABLE',
            'message' => 'The search is not available right now. Try again later.',
        ]);
        Exceptions::assertReported(
            fn (SearchUnavailableException $exception): bool => str_contains($exception->getMessage(), 'project 12345'),
        );
    }

    public function test_the_log_has_the_numbers_but_never_the_query(): void
    {
        $messages = [];

        Event::listen(function (MessageLogged $message) use (&$messages): void {
            $messages[] = $message;
        });

        $this->search(['query' => 'my private question'])->assertStatus(200);

        $this->assertCount(1, $messages);
        $this->assertSame('search done', $messages[0]->message);
        $this->assertSame(
            ['embeddingModel', 'inputTokens', 'embeddingMs', 'databaseMs', 'resultCount'],
            array_keys($messages[0]->context),
        );
        $this->assertNotContains('my private question', $messages[0]->context);
    }

    public function test_smoke_search_prints_the_title_the_headings_and_the_score(): void
    {
        $this->insertChunks(['middle' => 60]);

        $exitCode = Artisan::call('smoke:search', ['question' => 'q']);

        $this->assertSame(0, $exitCode);
        $this->assertMatchesRegularExpression('/Page +\| Page > Part +\| 0\.500/', Artisan::output());
    }

    public function test_smoke_search_fails_when_the_api_does(): void
    {
        $exitCode = Artisan::call('smoke:search', ['question' => '  ']);

        $this->assertSame(1, $exitCode);
        $this->assertStringContainsString('the API answered 400', Artisan::output());
    }

    /**
     * @param  array<string, mixed>  $body
     * @return TestResponse<Response>
     */
    private function search(array $body): TestResponse
    {
        return $this->postJson('/api/search', $body);
    }

    /** @return TestResponse<Response> */
    private function sendBody(string $body, string $contentType): TestResponse
    {
        return $this->call('POST', '/api/search', server: ['CONTENT_TYPE' => $contentType], content: $body);
    }

    private function bindEmbedder(?UpstreamException $failure = null): RecordingEmbedder
    {
        $embedder = new RecordingEmbedder(self::MODEL, $this->createVector(0), $failure);

        $this->app->instance(Embedder::class, $embedder);

        return $embedder;
    }

    /**
     * A vector in the plane of the first two axes: 0 degrees is the query, 90 degrees has nothing in common with it.
     *
     * @return list<float>
     */
    private function createVector(float $degrees): array
    {
        $radians = deg2rad($degrees);

        return [cos($radians), sin($radians), ...array_fill(0, self::VECTOR_SIZE - 2, 0.0)];
    }

    /**
     * One page with these chunks, inserted in this order.
     *
     * @param  array<string, float|int|null>  $degreesByContent  the angle of each vector to the query
     */
    private function insertChunks(array $degreesByContent, ?string $embeddingModel = self::MODEL): void
    {
        $documentId = DB::table('documents')->insertGetId([
            'source_path' => uniqid('php-test-', more_entropy: true),
            'url' => self::PAGE_URL,
            'title' => 'Page',
            'content_hash' => 'hash',
        ]);
        $position = 0;

        foreach ($degreesByContent as $content => $degrees) {
            DB::table('chunks')->insert([
                'document_id' => $documentId,
                'position' => $position,
                'heading_path' => 'Page > Part',
                'content' => $content,
                'embedding' => $degrees === null ? null : json_encode($this->createVector($degrees)),
                'embedding_model' => $embeddingModel,
            ]);
            $position++;
        }
    }
}
