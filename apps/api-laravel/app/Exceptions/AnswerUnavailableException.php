<?php

declare(strict_types=1);

namespace App\Exceptions;

use RuntimeException;

/** The model failed before the end of its answer. The stream ends with an error event. */
final class AnswerUnavailableException extends RuntimeException {}
