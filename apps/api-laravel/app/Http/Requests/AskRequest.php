<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\Attributes\FailOnUnknownFields;
use Illuminate\Foundation\Http\FormRequest;

/** The same rules as components.schemas.AskRequest in contract/openapi.yaml. */
#[FailOnUnknownFields]
final class AskRequest extends FormRequest
{
    private const int QUESTION_MAX_LENGTH = 500;

    /**
     * The spaces at both ends are already removed: Laravel does it for every request (TrimStrings).
     *
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return ['question' => ['required', 'string', 'max:'.self::QUESTION_MAX_LENGTH]];
    }

    /**
     * Only the JSON body: by default Laravel also takes `?question=` from the address.
     *
     * @return array<array-key, mixed>
     */
    public function validationData(): array
    {
        return $this->json()->all();
    }

    public function getQuestion(): string
    {
        return $this->json()->getString('question');
    }
}
