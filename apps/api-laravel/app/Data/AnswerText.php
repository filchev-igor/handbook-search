<?php

declare(strict_types=1);

namespace App\Data;

/** The next piece of the answer. */
final readonly class AnswerText
{
    public function __construct(public string $text) {}
}
