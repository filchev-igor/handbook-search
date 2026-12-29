<?php

declare(strict_types=1);

namespace Tests;

use App\Contracts\LlmClient;
use App\Data\AnswerText;
use App\Data\LlmFinish;
use App\Data\LlmModel;
use Generator;
use Throwable;

/** Gives the events of a test and remembers the prompts. */
final class ScriptedLlm implements LlmClient
{
    private const int SILENT_STEP_US = 100_000;

    /** @var list<string> */
    public private(set) array $userPrompts = [];

    /** @var list<string> */
    public private(set) array $systemPrompts = [];

    /** @param list<string|LlmFinish|Throwable|null> $script a text, the end, a failure, or null for 100 ms of silence */
    public function __construct(private readonly array $script) {}

    public function getModel(): LlmModel
    {
        return new LlmModel('scripted', 'test-llm', usdPerMillionInputTokens: 0.3, usdPerMillionOutputTokens: 2.5);
    }

    public function streamAnswer(string $systemPrompt, string $userPrompt): Generator
    {
        $this->systemPrompts[] = $systemPrompt;
        $this->userPrompts[] = $userPrompt;

        foreach ($this->script as $step) {
            if ($step instanceof Throwable) {
                throw $step;
            }

            if ($step === null) {
                usleep(self::SILENT_STEP_US);
            }

            yield is_string($step) ? new AnswerText($step) : $step;
        }
    }
}
