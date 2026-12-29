<?php

declare(strict_types=1);

namespace App\Services\Embedding;

use App\Contracts\Embedder;
use App\Data\QueryEmbedding;
use App\Enums\EmbeddingTextFormat;
use App\Services\ProviderClient;

final readonly class OllamaEmbedder implements Embedder
{
    private const string MODEL = 'embeddinggemma:300m';

    public function __construct(
        private ProviderClient $providerClient,
        private EmbeddingTextFormat $textFormat,
        private string $baseUrl,
        private float $timeoutSeconds,
    ) {}

    public function getEmbeddingModel(): string
    {
        return EmbeddingFormat::buildEmbeddingModel(self::MODEL, $this->textFormat);
    }

    public function embedQuery(string $query): QueryEmbedding
    {
        $url = rtrim($this->baseUrl, '/').'/api/embed';

        $answer = $this->providerClient->postJson(
            url: $url,
            headers: [],
            // Without `truncate: false` a text that is too long would be cut silently.
            body: [
                'model' => self::MODEL,
                'input' => [EmbeddingFormat::formatQueryText($query)],
                'truncate' => false,
            ],
            timeoutSeconds: $this->timeoutSeconds,
        );
        $vector = EmbeddingFormat::parseVector(data_get($answer, 'embeddings.0'));
        $inputTokens = data_get($answer, 'prompt_eval_count');

        return new QueryEmbedding($vector, is_int($inputTokens) ? $inputTokens : null);
    }
}
