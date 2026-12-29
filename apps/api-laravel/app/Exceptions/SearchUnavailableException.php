<?php

declare(strict_types=1);

namespace App\Exceptions;

use RuntimeException;

/** The embedding provider failed, so there is nothing to search with. ErrorResponder turns it into a 503. */
final class SearchUnavailableException extends RuntimeException {}
