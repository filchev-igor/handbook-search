<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Services\Llm\LlmStream;
use PHPUnit\Framework\TestCase;

final class LlmStreamTest extends TestCase
{
    public function test_it_joins_a_line_and_a_letter_that_were_cut_and_keeps_the_silence(): void
    {
        // "ž" takes two bytes: C5 BE.
        $lines = $this->readLines(["{\"a\":\"\xC5", null, "\xBE\"}\n{\"b\"", ':2}']);

        $this->assertSame([null, '{"a":"ž"}', '{"b":2}'], $lines);
    }

    public function test_it_gives_the_data_of_every_event_and_skips_names_and_comments(): void
    {
        $events = $this->readEvents(["event: a\ndata: {\"n\":1}\n\n: ping\n\n", null, "data:{\"n\":2}\n\n"]);

        $this->assertSame(['{"n":1}', null, '{"n":2}'], $events);
    }

    public function test_it_understands_windows_line_ends_and_several_data_lines(): void
    {
        $this->assertSame(["one\ntwo"], $this->readEvents(["data: one\r", "\ndata: two\r\n\r\n"]));
    }

    public function test_it_drops_an_event_that_was_cut_before_its_end(): void
    {
        $this->assertSame(['one'], $this->readEvents(["data: one\n\ndata: tw"]));
    }

    /**
     * @param  list<string|null>  $parts
     * @return list<string|null>
     */
    private function readLines(array $parts): array
    {
        return iterator_to_array(LlmStream::readLines($parts), preserve_keys: false);
    }

    /**
     * @param  list<string|null>  $parts
     * @return list<string|null>
     */
    private function readEvents(array $parts): array
    {
        $lines = LlmStream::readLines($parts);

        return iterator_to_array(LlmStream::readEventData($lines), preserve_keys: false);
    }
}
