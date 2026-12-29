<?php

declare(strict_types=1);

namespace App\Contracts;

use App\Data\AnswerText;
use App\Data\LlmFinish;
use App\Data\LlmModel;
use App\Exceptions\UpstreamException;
use Generator;

/** Writes answers; the provider behind it is chosen by LLM_PROVIDER. */
interface LlmClient
{
    public function getModel(): LlmModel;

    /**
     * Pieces of text, then exactly one finish. Null means "nothing for the reader yet": it comes several times a second,
     * so the caller can look whether the reader is still there. When the caller drops the generator, the call is closed.
     *
     * @param  string  $systemPrompt  the rules for the model
     * @param  string  $userPrompt  the sources and the question
     * @return Generator<int, AnswerText|LlmFinish|null>
     *
     * @throws UpstreamException when the provider fails, refuses or stops before the end
     */
    public function streamAnswer(string $systemPrompt, string $userPrompt): Generator;
}
