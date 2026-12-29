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

/** The same request as in api-node (ollama-llm.ts). */
final readonly class OllamaLlm implements LlmClient
{
    private const string MODEL = 'qwen3.5:4b';

    /** Long on purpose: a CPU reads the whole prompt before the first word, and the first call also loads the model. */
    private const float SILENCE_TIMEOUT_SECONDS = 300.0;

    /** The prompt and the answer together. Ollama cuts a longer prompt silently, so the limit is far above our prompt. */
    private const int CONTEXT_TOKENS = 8_192;

    public function __construct(
        private ProviderStreamClient $streamClient,
        private string $baseUrl,
    ) {}

    public function getModel(): LlmModel
    {
        return new LlmModel('ollama', self::MODEL);
    }

    public function streamAnswer(string $systemPrompt, string $userPrompt): Generator
    {
        $url = rtrim($this->baseUrl, '/').'/api/chat';

        $parts = $this->streamClient->postForStream(
            url: $url,
            headers: [],
            body: [
                'model' => self::MODEL,
                'messages' => [
                    ['role' => 'system', 'content' => $systemPrompt],
                    ['role' => 'user', 'content' => $userPrompt],
                ],
                'stream' => true,
                // Thinking would take minutes on a CPU.
                'think' => false,
                'options' => ['num_ctx' => self::CONTEXT_TOKENS, 'num_predict' => LlmStream::MAX_OUTPUT_TOKENS],
            ],
            silenceTimeoutSeconds: self::SILENCE_TIMEOUT_SECONDS,
        );
        // Not SSE: Ollama sends one JSON object per line.
        $rawEvents = LlmStream::readLines($parts);

        return LlmStream::translate($rawEvents, $this->translateEvent(...));
    }

    /** @param array<array-key, mixed> $event */
    private function translateEvent(array $event): AnswerText|LlmFinish|null
    {
        $text = data_get($event, 'message.content');

        if (isset($event['error'])) {
            throw new UpstreamException('Ollama stopped: '.json_encode($event['error']));
        }

        if (($event['done'] ?? false) === true) {
            return new LlmFinish(
                isCutOff: ($event['done_reason'] ?? null) === 'length',
                inputTokens: LlmStream::readTokenCount($event['prompt_eval_count'] ?? null),
                outputTokens: LlmStream::readTokenCount($event['eval_count'] ?? null),
            );
        }

        return is_string($text) && $text !== '' ? new AnswerText($text) : null;
    }
}
