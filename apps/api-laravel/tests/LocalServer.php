<?php

declare(strict_types=1);

namespace Tests;

use RuntimeException;

/**
 * A server on 127.0.0.1 with a random port that lives in the process of the test.
 * That works because our stream client gives control back while it waits: the test moves both sides step by step.
 */
final class LocalServer
{
    public readonly string $url;

    /** @var resource */
    private $listener;

    /** @var resource|null */
    private $connection = null;

    public function __construct()
    {
        $listener = stream_socket_server('tcp://127.0.0.1:0');

        if ($listener === false) {
            throw new RuntimeException('The local server did not start');
        }

        $this->listener = $listener;
        $this->url = 'http://'.stream_socket_get_name($listener, remote: false);
    }

    /** Takes the waiting request and answers with the headers of an open stream. */
    public function acceptRequest(): void
    {
        $connection = stream_socket_accept($this->listener, timeout: 1);

        if ($connection === false) {
            throw new RuntimeException('No request came');
        }

        // The request is small and comes at once; it is read so that the close of the client is seen later.
        fread($connection, 65_536);
        stream_set_blocking($connection, false);
        $this->connection = $connection;
        $this->write("HTTP/1.1 200 OK\r\nConnection: close\r\n\r\n");
    }

    public function write(string $text): void
    {
        fwrite($this->getConnection(), $text);
    }

    public function closeConnection(): void
    {
        fclose($this->getConnection());
        $this->connection = null;
    }

    public function isClientGone(): bool
    {
        // feof() knows it only after a read.
        fread($this->getConnection(), 1);

        return feof($this->getConnection());
    }

    /** @return resource */
    private function getConnection()
    {
        return $this->connection ?? throw new RuntimeException('There is no connection');
    }
}
