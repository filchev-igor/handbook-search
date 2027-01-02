<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Exceptions\UpstreamException;
use App\Services\ProviderStreamClient;
use Generator;
use GuzzleHttp\TransportSharing;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use Tests\LocalServer;
use Tests\TestCase;

final class ProviderStreamClientTest extends TestCase
{
    private const string URL = 'https://example.com/stream';

    /** Steps of at most 100 ms: far more than a local connection needs. */
    private const int MAX_STEPS = 30;

    protected function setUp(): void
    {
        parent::setUp();

        Http::allowStrayRequests(['http://127.0.0.1:*']);
    }

    public function test_it_gives_each_part_at_once_and_null_during_a_silence(): void
    {
        $server = new LocalServer;
        $parts = $this->openStream($server);

        $server->write('one');
        $this->assertSame('one', $this->readNextPart($parts));

        $parts->next();
        $this->assertNull($parts->current());

        $server->write('two');
        $this->assertSame('two', $this->readNextPart($parts));

        $server->closeConnection();
        $this->assertNull($this->readNextPart($parts));
        $this->assertFalse($parts->valid());
    }

    public function test_it_closes_the_connection_when_the_caller_stops_reading(): void
    {
        $server = new LocalServer;
        $parts = $this->openStream($server);

        $server->write('one');
        $this->assertSame('one', $this->readNextPart($parts));
        $this->assertFalse($server->isClientGone());

        unset($parts);

        $this->assertTrue($server->isClientGone());
    }

    public function test_it_gives_up_after_a_silence_that_is_too_long(): void
    {
        $server = new LocalServer;
        $parts = $this->openStream($server, silenceTimeoutSeconds: 0.2);

        $this->expectException(UpstreamException::class);
        $this->expectExceptionMessage('did not answer in time');

        $this->readNextPart($parts);
    }

    public function test_it_repeats_after_429_and_5xx_with_growing_pauses_in_short_steps(): void
    {
        Sleep::fake();
        Http::fakeSequence()->push('quota', 429)->push('broken', 500)->push('broken', 503)->push('text');

        $this->assertSame(['text'], $this->readAll());
        Http::assertSentCount(4);
        // 1 s, 2 s and 4 s in steps of 100 ms.
        Sleep::assertSleptTimes(70);
    }

    public function test_it_gives_up_after_four_attempts_with_the_reason(): void
    {
        Sleep::fake();
        Http::fake(['*' => Http::response('quota is over', 429)]);

        $this->assertStringContainsString('429: quota is over', $this->catchFailure());
        Http::assertSentCount(4);
    }

    public function test_it_does_not_repeat_a_call_that_was_refused_redirected_or_not_connected(): void
    {
        Http::fakeSequence()
            ->push('wrong key', 403)
            ->push('', 302, ['Location' => 'https://example.com'])
            ->pushFailedConnection();

        $this->assertStringContainsString('403: wrong key', $this->catchFailure());
        $this->assertStringContainsString('302', $this->catchFailure());
        Http::assertSentCount(2);
        // Laravel does not count this one; a repeated call would find the sequence empty and fail in another way.
        $this->assertStringContainsString('cannot be reached', $this->catchFailure());
    }

    public function test_it_sends_json_with_our_headers_and_without_a_limit_for_the_whole_answer(): void
    {
        Http::fake(function (Request $request, array $options) {
            $this->assertSame('POST', $request->method());
            $this->assertSame(['secret'], $request->header('x-key'));
            $this->assertSame(['a' => 1], $request->data());
            $this->assertSame(0, $options['timeout']);
            $this->assertFalse($options['allow_redirects']);

            return Http::response('text');
        });

        $this->assertSame(['text'], $this->readAll());
    }

    /** @return Generator<int, string|null> */
    private function openStream(LocalServer $server, float $silenceTimeoutSeconds = 5.0): Generator
    {
        $client = new ProviderStreamClient(TransportSharing::PERSISTENT_REQUIRE);
        $parts = $client->postForStream($server->url, [], [], $silenceTimeoutSeconds);

        // The first step sends the request; the second is there in case the connection was not ready yet.
        $parts->current();
        $parts->next();
        $server->acceptRequest();

        return $parts;
    }

    /** @param Generator<int, string|null> $parts */
    private function readNextPart(Generator $parts): ?string
    {
        for ($step = 1; $step <= self::MAX_STEPS && $parts->valid(); $step++) {
            $parts->next();

            if ($parts->current() !== null) {
                return $parts->current();
            }
        }

        return null;
    }

    /** @return list<string> */
    private function readAll(): array
    {
        $client = new ProviderStreamClient(TransportSharing::PERSISTENT_REQUIRE);
        $parts = $client->postForStream(self::URL, ['x-key' => 'secret'], ['a' => 1], 5.0);
        $texts = array_filter(iterator_to_array($parts, preserve_keys: false), is_string(...));

        return array_values($texts);
    }

    private function catchFailure(): string
    {
        try {
            $this->readAll();
        } catch (UpstreamException $exception) {
            return $exception->getMessage();
        }

        $this->fail('The call was expected to fail');
    }
}
