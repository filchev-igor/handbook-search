<?php

declare(strict_types=1);

namespace App\Enums;

/** The values of LLM_PROVIDER. api-node also knows `claude`; here it is refused at the start. */
enum LlmProvider: string
{
    case Gemini = 'gemini';
    case Ollama = 'ollama';
    /** For tests: prepared answers, no network and no cost. */
    case Fake = 'fake';
}
