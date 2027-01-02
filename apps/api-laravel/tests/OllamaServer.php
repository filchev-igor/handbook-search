<?php

declare(strict_types=1);

namespace Tests;

use Symfony\Component\Process\InputStream;
use Symfony\Component\Process\Process;

/** Runs serve-ollama.php on 127.0.0.1 with a random port. */
final class OllamaServer
{
    private const float START_TIMEOUT_SECONDS = 5.0;

    public readonly string $url;

    private readonly Process $process;

    private readonly InputStream $input;

    public function __construct()
    {
        // It stays open: the server ends when it is closed, also when the test process dies.
        $this->input = new InputStream;
        $this->process = new Process([PHP_BINARY, __DIR__.'/serve-ollama.php'], timeout: self::START_TIMEOUT_SECONDS);
        $this->process->setInput($this->input);
        $this->process->start();
        // The first line is the address.
        $this->process->waitUntil(fn (string $type, string $text): bool => str_contains($text, PHP_EOL));
        $this->process->setTimeout(null);
        $this->url = 'http://'.trim($this->process->getOutput());
    }

    public function stop(): void
    {
        $this->input->close();
        $this->process->stop();
    }
}
