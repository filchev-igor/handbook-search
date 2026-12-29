<?php

declare(strict_types=1);

namespace App\Services\Answer;

use App\Data\SearchResult;
use Illuminate\Support\Facades\File;
use RuntimeException;

/** What the model reads; the same texts as in api-node (answer-prompt.ts, build-answer-prompt.ts). */
final class AnswerPrompt
{
    /** Goes to the log and to the evals; also the name of the file in resources/prompts/. */
    public const string VERSION = 'answer-v2';

    /** The model writes this word, and nothing else, when the sources do not answer the question. */
    public const string NOT_COVERED_MARKER = 'NOT_COVERED';

    private const string OUR_TAGS = '/<(?=\s*\/?\s*(?:source|question)\b)/iu';

    /** The rules for the model. A Vitest test of api-node checks that the file is equal to its own prompt. */
    public static function readSystemPrompt(): string
    {
        return rtrim(File::get(resource_path('prompts/'.self::VERSION.'.txt')));
    }

    /**
     * The sources first and the question last: models follow better what stands at the end of a long prompt.
     *
     * @param  list<SearchResult>  $parts
     */
    public static function buildUserPrompt(string $question, array $parts): string
    {
        $sourceTexts = array_map(self::formatPart(...), $parts);
        $questionText = "<question>\n".self::escapeTags($question)."\n</question>";

        return implode("\n\n", [...$sourceTexts, $questionText]);
    }

    private static function formatPart(SearchResult $part): string
    {
        $headingPath = self::escapeTags($part->headingPath);
        $content = self::escapeTags($part->content);

        return "<source>\n{$headingPath}\n\n{$content}\n</source>";
    }

    /**
     * Text from outside must not close our tags: `</source>` inside a page would let the rest of it look like our own
     * words. Only these tags are changed, so code and HTML examples of the handbook stay as they are.
     */
    private static function escapeTags(string $text): string
    {
        // Null means that the text is not valid UTF-8. Never go on with a text that was not escaped.
        return preg_replace(self::OUR_TAGS, '&lt;', $text) ?? throw new RuntimeException(preg_last_error_msg());
    }
}
