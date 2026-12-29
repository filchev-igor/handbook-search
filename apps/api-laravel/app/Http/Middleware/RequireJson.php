<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\UnsupportedMediaTypeHttpException;

/**
 * Only application/json is read, as in api-node. A website may send plain text or a form to this API without asking the
 * browser first (no CORS preflight), and Laravel would read the fields of a form as if they were JSON.
 */
final class RequireJson
{
    private const string JSON_MEDIA_TYPE = 'application/json';

    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next): Response
    {
        $contentType = $request->headers->get('Content-Type', '') ?? '';
        // `application/json; charset=utf-8` is JSON too. Not isJson(): it also accepts `text/plain; x=/json`.
        $contentTypeParts = explode(';', $contentType);
        $mediaTypeWithSpaces = trim($contentTypeParts[0]);
        $mediaType = strtolower($mediaTypeWithSpaces);
        $hasNothingToRead = $contentType === '' && $request->getContent() === '';

        // A request without a body and its type goes on to the validation, which answers 400.
        if ($mediaType !== self::JSON_MEDIA_TYPE && ! $hasNothingToRead) {
            throw new UnsupportedMediaTypeHttpException('Only application/json is accepted');
        }

        return $next($request);
    }
}
