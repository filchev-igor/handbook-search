<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\Attributes\FailOnUnknownFields;
use Illuminate\Foundation\Http\FormRequest;

/** The same rules as components.schemas.SearchRequest in contract/openapi.yaml. */
#[FailOnUnknownFields]
final class SearchRequest extends FormRequest
{
    private const int QUERY_MAX_LENGTH = 500;

    private const int DEFAULT_LIMIT = 5;

    private const int MAX_LIMIT = 20;

    /**
     * The spaces at both ends are already removed: Laravel does it for every request (TrimStrings).
     *
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'query' => ['required', 'string', 'max:'.self::QUERY_MAX_LENGTH],
            // strict: "5" as a text is not a number. required: the field may be missing, but not null.
            // Not integer:strict: 5.0 is a whole number in JSON, but PHP reads it as a float.
            'limit' => ['sometimes', 'required', 'numeric:strict', 'multiple_of:1', 'between:1,'.self::MAX_LIMIT],
        ];
    }

    /**
     * Only the JSON body: by default Laravel also takes `?query=` from the address.
     *
     * @return array<array-key, mixed>
     */
    public function validationData(): array
    {
        return $this->json()->all();
    }

    public function getSearchQuery(): string
    {
        return $this->json()->getString('query');
    }

    public function getLimit(): int
    {
        return $this->json()->getInt('limit', self::DEFAULT_LIMIT);
    }
}
