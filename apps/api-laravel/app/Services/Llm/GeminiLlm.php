<?php

declare(strict_types=1);

namespace App\Services\Llm;

use App\Contracts\LlmClient;
use App\Data\AnswerText;
use App\Data\LlmFinish;
use App\Data\LlmModel;
use App\Exceptions\UpstreamException;
use App\Services\ProviderStreamClient;
use Generator;
use SensitiveParameter;

/** The same request as in api-node (gemini-llm.ts). */
final readonly class GeminiLlm implements LlmClient
{
    private const string MODEL = 'gemini-3.5-flash-lite';

    private const string URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

    private const float SILENCE_TIMEOUT_SECONDS = 30.0;

    public function __construct(
        private ProviderStreamClient $streamClient,
        #[SensitiveParameter] private string $apiKey,
    ) {}

    public function getModel(): LlmModel
    {
        // The paid tier, December 2026.
        return new LlmModel('gemini', self::MODEL, usdPerMillionInputTokens: 0.3, usdPerMillionOutputTokens: 2.5);
    }

    public function streamAnswer(string $systemPrompt, string $userPrompt): Generator
    {
        $parts = $this->streamClient->postForStream(
            url: self::URL,
            // In a header, not in the URL: URLs end up in logs.
            headers: ['x-goog-api-key' => $this->apiKey],
            body: [
                'model' => self::MODEL,
                'system_instruction' => $systemPrompt,
                'input' => $userPrompt,
                'stream' => true,
                // By default Google keeps the request and the answer for later turns; we have no later turns.
                'store' => false,
                // The answer is already in the sources, so long thinking would only delay the first word.
                'generation_config' => [
                    'max_output_tokens' => LlmStream::MAX_OUTPUT_TOKENS,
                    'thinking_level' => 'minimal',
                ],
            ],
            silenceTimeoutSeconds: self::SILENCE_TIMEOUT_SECONDS,
        );
        $lines = LlmStream::readLines($parts);
        $rawEvents = LlmStream::readEventData($lines);

        return LlmStream::translate($rawEvents, $this->translateEvent(...));
    }

    /** @param array<array-key, mixed> $event */
    private function translateEvent(array $event): AnswerText|LlmFinish|null
    {
        $text = data_get($event, 'delta.text');
        // Thinking comes as deltas of other types (`thought_summary`, `thought_signature`).
        $isTextDelta = data_get($event, 'delta.type') === 'text' && is_string($text) && $text !== '';

        return match (data_get($event, 'event_type')) {
            'error' => throw new UpstreamException('Gemini stopped: '.json_encode(data_get($event, 'error.message'))),
            'step.delta' => $isTextDelta ? new AnswerText($text) : null,
            'interaction.completed' => $this->createFinish($event),
            default => null,
        };
    }

    /** @param array<array-key, mixed> $event */
    private function createFinish(array $event): LlmFinish
    {
        $status = data_get($event, 'interaction.status');
        $isCutOff = $status === 'incomplete';

        if ($status !== 'completed' && ! $isCutOff) {
            throw new UpstreamException('Gemini ended with the status '.json_encode($status));
        }

        $answerTokens = LlmStream::readTokenCount(data_get($event, 'interaction.usage.total_output_tokens'));
        $thoughtTokens = LlmStream::readTokenCount(data_get($event, 'interaction.usage.total_thought_tokens')) ?? 0;

        return new LlmFinish(
            isCutOff: $isCutOff,
            inputTokens: LlmStream::readTokenCount(data_get($event, 'interaction.usage.total_input_tokens')),
            // Gemini counts thinking apart from the answer, but bills both as output.
            outputTokens: $answerTokens === null ? null : $answerTokens + $thoughtTokens,
        );
    }
}
