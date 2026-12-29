<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * One real search through the whole app, without a server: the twin of smoke:search in api-node.
 * It uses the real database and the real embedder, so every run is one paid call of a few tokens.
 */
final class SmokeSearch extends Command
{
    private const int RESULT_LIMIT = 5;

    private const int SCORE_DECIMALS = 3;

    protected $signature = 'smoke:search {question : What to look for}';

    protected $description = 'Search the handbook once and print the titles, headings and scores of the top 5';

    /** The kernel is the entry of Laravel for an HTTP request, so the middleware and the validation run too. */
    public function handle(Kernel $kernel): int
    {
        $body = json_encode(
            ['query' => $this->argument('question'), 'limit' => self::RESULT_LIMIT],
            JSON_THROW_ON_ERROR,
        );
        $request = Request::create(
            '/api/search',
            Request::METHOD_POST,
            server: ['CONTENT_TYPE' => 'application/json'],
            content: $body,
        );
        $response = $kernel->handle($request);
        $responseText = (string) $response->getContent();

        if ($response->getStatusCode() !== Response::HTTP_OK) {
            $this->error("Smoke search failed: the API answered {$response->getStatusCode()}: {$responseText}");

            return self::FAILURE;
        }

        /** @var array{results: list<array{title: string, headingPath: string, score: float|int}>} $answer */
        $answer = json_decode($responseText, associative: true, flags: JSON_THROW_ON_ERROR);
        $rows = array_map(
            fn (array $result): array => [
                $result['title'],
                $result['headingPath'],
                number_format($result['score'], self::SCORE_DECIMALS),
            ],
            $answer['results'],
        );

        $this->table(['title', 'headingPath', 'score'], $rows);

        return self::SUCCESS;
    }
}
