<?php

declare(strict_types=1);

namespace App\Services\Llm;

use App\Contracts\LlmClient;
use App\Data\AnswerText;
use App\Data\LlmFinish;
use App\Data\LlmModel;
use Generator;
use Illuminate\Support\Sleep;

/** For tests: the same prepared answers as in api-node (fake-llm.ts), and a silence to test a reader who leaves in it. */
final readonly class FakeLlm implements LlmClient
{
    private const int PIECE_PAUSE_MS = 150;

    private const int LONG_ANSWER_PIECES = 200;

    /** With the pause above about 30 seconds: a test has the time to leave. */
    private const int SILENT_STEPS = 200;

    private const string QUESTION_TAG = '<question>';

    private const array SHORT_ANSWER = ['The support ', 'manager ', 'of the week ', 'is on ', 'call.'];

    public function getModel(): LlmModel
    {
        return new LlmModel('fake', 'fake-llm');
    }

    public function streamAnswer(string $systemPrompt, string $userPrompt): Generator
    {
        $questionStart = (int) strrpos($userPrompt, self::QUESTION_TAG);
        $question = mb_strtolower(substr($userPrompt, $questionStart));
        $silentSteps = str_contains($question, 'silence') ? self::SILENT_STEPS : 0;

        for ($step = 1; $step <= $silentSteps; $step++) {
            Sleep::for(self::PIECE_PAUSE_MS)->milliseconds();

            yield null;
        }

        foreach ($this->findAnswer($question) as $text) {
            Sleep::for(self::PIECE_PAUSE_MS)->milliseconds();

            yield new AnswerText($text);
        }

        yield new LlmFinish(isCutOff: false, inputTokens: 0, outputTokens: 0);
    }

    /** @return list<string> */
    private function findAnswer(string $question): array
    {
        if (! str_contains($question, 'expense')) {
            return self::SHORT_ANSWER;
        }

        return array_map(fn (int $step): string => "Step {$step}. ", range(1, self::LONG_ANSWER_PIECES));
    }
}
