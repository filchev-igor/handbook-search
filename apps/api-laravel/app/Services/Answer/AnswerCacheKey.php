<?php

declare(strict_types=1);

namespace App\Services\Answer;

use App\Data\LlmModel;
use RuntimeException;

/**
 * The key of `x-answer-cache` in contract/openapi.yaml, from everything that changes an answer.
 * api-node (build-answer-cache-key.ts) must build the same one, or the cache is not shared.
 */
final readonly class AnswerCacheKey
{
    /** A new version makes every stored answer unreachable: for a change of the key or of the stored format. */
    private const string FORMAT_VERSION = 'answer-cache-v1';

    /** Only ASCII: `\s` is not the same in PHP and JavaScript. */
    private const string SPACES = '/[ \t\n\x0B\f\r]+/';

    /** @param string $embeddingModel with the vector size and the text format */
    public function __construct(
        private string $promptVersion,
        private LlmModel $model,
        private string $embeddingModel,
        private float $relevanceThreshold,
        private int $partLimit,
    ) {}

    /** @param string $question already without spaces at both ends, as the request gives it */
    public function build(string $question): string
    {
        return hash('sha256', implode("\n", [
            self::FORMAT_VERSION,
            $this->promptVersion,
            "{$this->model->provider}/{$this->model->model}",
            $this->embeddingModel,
            // As a text of a fixed length; `F` and not `f`: always with a point, whatever the language of the server.
            sprintf('%.4F', $this->relevanceThreshold),
            (string) $this->partLimit,
            $this->normalizeQuestion($question),
        ]));
    }

    private function normalizeQuestion(string $question): string
    {
        $spacedQuestion = preg_replace(self::SPACES, ' ', $question) ?? throw new RuntimeException(preg_last_error_msg());

        // Since PHP 8.2 it changes only A to Z, like api-node; mb_strtolower would change other alphabets too.
        return strtolower($spacedQuestion);
    }
}
