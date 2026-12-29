<?php

declare(strict_types=1);

namespace App\Data;

use Symfony\Component\HttpFoundation\Response;

/** Another service answered with an error status. */
final readonly class RefusedAnswer
{
    /** @param string $body the reason, for the log */
    public function __construct(
        public int $status,
        public string $body,
    ) {}

    /** 429 (too many requests) and 5xx (the service is failing) may pass if we wait; another status will not change. */
    public function isTemporary(): bool
    {
        return $this->status === Response::HTTP_TOO_MANY_REQUESTS
            || $this->status >= Response::HTTP_INTERNAL_SERVER_ERROR;
    }
}
