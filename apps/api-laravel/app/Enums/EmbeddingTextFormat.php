<?php

declare(strict_types=1);

namespace App\Enums;

/** The values of EMBEDDING_TEXT_FORMAT: what api-node made the vector of a chunk from. */
enum EmbeddingTextFormat: string
{
    case HeadingContent = 'heading-content';
    case Content = 'content';
}
