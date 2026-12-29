<?php

declare(strict_types=1);

namespace App\Exceptions;

use RuntimeException;

/** A call to another service failed. The message is for the log, never for the client. */
final class UpstreamException extends RuntimeException {}
