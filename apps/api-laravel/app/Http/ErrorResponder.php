<?php

declare(strict_types=1);

namespace App\Http;

use App\Exceptions\SearchUnavailableException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/** What the client may know about an error: a fixed message per kind, never the text of the exception. */
final class ErrorResponder
{
    public static function respond(Throwable $exception): JsonResponse
    {
        if ($exception instanceof SearchUnavailableException) {
            return self::createResponse(
                Response::HTTP_SERVICE_UNAVAILABLE,
                'SEARCH_UNAVAILABLE',
                'The search is not available right now. Try again later.',
            );
        }

        $status = self::readStatus($exception);

        // A known path with another method is a 404 too: api-node (Fastify) does not tell them apart.
        if ($status === Response::HTTP_NOT_FOUND || $status === Response::HTTP_METHOD_NOT_ALLOWED) {
            return self::createResponse(Response::HTTP_NOT_FOUND, 'NOT_FOUND', 'This route does not exist.');
        }

        $isClientError = $status >= Response::HTTP_BAD_REQUEST && $status < Response::HTTP_INTERNAL_SERVER_ERROR;

        if ($isClientError) {
            return self::createResponse($status, 'BAD_REQUEST', 'The request is not valid.');
        }

        return self::createResponse(
            Response::HTTP_INTERNAL_SERVER_ERROR,
            'INTERNAL_ERROR',
            'Something went wrong on the server.',
        );
    }

    private static function readStatus(Throwable $exception): int
    {
        return match (true) {
            // Laravel would answer 422; the contract says 400.
            $exception instanceof ValidationException => Response::HTTP_BAD_REQUEST,
            $exception instanceof HttpExceptionInterface => $exception->getStatusCode(),
            default => Response::HTTP_INTERNAL_SERVER_ERROR,
        };
    }

    private static function createResponse(int $status, string $code, string $message): JsonResponse
    {
        return new JsonResponse(['status' => $status, 'code' => $code, 'message' => $message], $status);
    }
}
