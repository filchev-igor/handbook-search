<?php

declare(strict_types=1);

namespace App\Services\Embedding;

use App\Contracts\Embedder;
use App\Data\QueryEmbedding;
use App\Enums\EmbeddingTextFormat;
use App\Services\ProviderClient;
use SensitiveParameter;

final readonly class GeminiEmbedder implements Embedder
{
    private const string MODEL = 'gemini-embedding-2';

    private const string URL = 'https://generativelanguage.googleapis.com/v1beta/models/'.self::MODEL.':batchEmbedContents';

    public function __construct(
        private ProviderClient $providerClient,
        private EmbeddingTextFormat $textFormat,
        #[SensitiveParameter] private string $apiKey,
        private float $timeoutSeconds,
    ) {}

    public function getEmbeddingModel(): string
    {
        return EmbeddingFormat::buildEmbeddingModel(self::MODEL, $this->textFormat);
    }

    public function embedQuery(string $query): QueryEmbedding
    {
        $embedRequest = [
            'model' => 'models/'.self::MODEL,
            'content' => ['parts' => [['text' => EmbeddingFormat::formatQueryText($query)]]],
            // The default is 3,072 numbers. A text that is too long is an error, not a silent cut.
            'embedContentConfig' => ['outputDimensionality' => EmbeddingFormat::DIMENSIONS, 'autoTruncate' => false],
        ];

        $answer = $this->providerClient->postJson(
            url: self::URL,
            // In a header, not in the URL: URLs end up in logs.
            headers: ['x-goog-api-key' => $this->apiKey],
            body: ['requests' => [$embedRequest]],
            timeoutSeconds: $this->timeoutSeconds,
        );
        $vector = EmbeddingFormat::parseVector(data_get($answer, 'embeddings.0.values'));
        $inputTokens = data_get($answer, 'usageMetadata.promptTokenCount');

        return new QueryEmbedding($vector, is_int($inputTokens) ? $inputTokens : null);
    }
}
