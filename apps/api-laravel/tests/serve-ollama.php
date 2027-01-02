<?php

declare(strict_types=1);

// A small Ollama for OllamaServer.php, in a process of its own: an ordinary call of `Http` waits for the whole answer, so the
// test cannot play the server meanwhile. It keeps connections open and answers with the number of the connection: as the
// tokens of an embedding, and as the text of a chat. It ends when its input is closed, so it cannot outlive the test.
//   "stay silent" in a request: the answer begins and never ends.
//   "close after this" in a request: the connection is closed after the answer, without a word about it.

const VECTOR_LENGTH = 768;
const READ_LENGTH = 65_536;
const HEADERS_END = "\r\n\r\n";

$isWholeRequest = static function (string $request): bool {
    [$headers, $body] = [...explode(HEADERS_END, $request, 2), ''];

    return str_contains($request, HEADERS_END)
        && preg_match('/^content-length: (\d+)/mi', $headers, $matches) === 1
        && strlen($body) >= (int) $matches[1];
};

$buildAnswer = static function (string $request, int $connectionNumber): string {
    $chatLine = json_encode(['message' => ['content' => (string) $connectionNumber]])."\n";

    if (str_contains($request, 'stay silent')) {
        $chunkLength = dechex(strlen($chatLine));

        return "HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n{$chunkLength}\r\n{$chatLine}\r\n";
    }

    $embedding = ['embeddings' => [array_fill(0, VECTOR_LENGTH, 0.5)], 'prompt_eval_count' => $connectionNumber];
    $isChat = str_starts_with($request, 'POST /api/chat');
    $body = $isChat ? $chatLine.json_encode(['done' => true])."\n" : (string) json_encode($embedding);
    $bodyLength = strlen($body);

    return "HTTP/1.1 200 OK\r\nContent-Length: {$bodyLength}\r\n\r\n{$body}";
};

// The address comes from the caller; port 0 means any free port.
$listener = stream_socket_server('tcp://'.($argv[1] ?? '127.0.0.1:0'));

if ($listener === false) {
    exit(1);
}

echo stream_socket_get_name($listener, remote: false), PHP_EOL;

/** @var array<int, resource> $connections by their number */
$connections = [];
/** @var array<int, string> $requests what has arrived on each connection */
$requests = [];
$connectionCount = 0;

while (! feof(STDIN)) {
    $readable = [STDIN, $listener, ...$connections];
    $writable = null;
    $exceptional = null;
    stream_select($readable, $writable, $exceptional, null);

    if (in_array(STDIN, $readable, true)) {
        // feof() knows about the end only after a read.
        fread(STDIN, READ_LENGTH);
    }

    if (in_array($listener, $readable, true)) {
        $connection = stream_socket_accept($listener);

        if ($connection !== false) {
            $connectionCount++;
            $connections[$connectionCount] = $connection;
            $requests[$connectionCount] = '';
        }
    }

    foreach (array_intersect_key($connections, $requests) as $number => $connection) {
        if (! in_array($connection, $readable, true)) {
            continue;
        }

        $bytes = (string) fread($connection, READ_LENGTH);
        $requests[$number] .= $bytes;
        $isWhole = $isWholeRequest($requests[$number]);

        if ($bytes !== '' && ! $isWhole) {
            continue;
        }

        if ($isWhole) {
            fwrite($connection, $buildAnswer($requests[$number], $number));
        }

        if ($bytes === '' || str_contains($requests[$number], 'close after this')) {
            fclose($connection);
            unset($connections[$number], $requests[$number]);

            continue;
        }

        $requests[$number] = '';
    }
}
