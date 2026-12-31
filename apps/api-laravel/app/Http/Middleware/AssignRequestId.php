<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gives every request an id for the log and for the answer: the one of Nginx, or a new one when there is none.
 * Context is the memory of Laravel for one request; it adds its values to every line of the log by itself.
 */
final class AssignRequestId
{
    private const string HEADER = 'X-Request-Id';

    /** The same name as in the logs of Nginx and api-node. */
    private const string LOG_FIELD = 'requestId';

    /** As in api-node and contract/openapi.yaml; D: `$` is only the very end, not the place before a last line break. */
    private const string PATTERN = '/^[0-9A-Za-z-]{1,64}$/D';

    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next): Response
    {
        $receivedId = $request->headers->get(self::HEADER, '') ?? '';
        $isAccepted = preg_match(self::PATTERN, $receivedId) === 1;
        $requestId = $isAccepted ? $receivedId : Str::uuid()->toString();

        Context::add(self::LOG_FIELD, $requestId);

        // An exception is already an error response here: Laravel turns it into one inside $next.
        $response = $next($request);
        $response->headers->set(self::HEADER, $requestId);

        return $response;
    }
}
