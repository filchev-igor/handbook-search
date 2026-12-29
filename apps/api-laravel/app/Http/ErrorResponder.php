<?php

declare(strict_types=1);

namespace App\Http;

use App\Exceptions\AnswerUnavailableException;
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
        $errorBody = self::createBody($exception);

        return new JsonResponse($errorBody, $errorBody['status']);
    }

    /**
     * Also the data of the `error` event of /api/ask, which has no status of its own.
     *
     * @return array{status: int, code: string, message: string}
     */
    public static function createBody(Throwable $exception): array
    {
        if ($exception instanceof SearchUnavailableException) {
            return self::formatBody(
                Response::HTTP_SERVICE_UNAVAILABLE,
                'SEARCH_UNAVAILABLE',
                'The search is not available right now. Try again later.',
            );
        }

        if ($exception instanceof AnswerUnavailableException) {
            return self::formatBody(
                Response::HTTP_SERVICE_UNAVAILABLE,
                'ANSWER_UNAVAILABLE',
                'The answer is not available right now. Try again later.',
            );
        }

        $status = self::readStatus($exception);

        // A known path with another method is a 404 too: api-node (Fastify) does not tell them apart.
        if ($status === Response::HTTP_NOT_FOUND || $status === Response::HTTP_METHOD_NOT_ALLOWED) {
            return self::formatBody(Response::HTTP_NOT_FOUND, 'NOT_FOUND', 'This route does not exist.');
        }

        $isClientError = $status >= Response::HTTP_BAD_REQUEST && $status < Response::HTTP_INTERNAL_SERVER_ERROR;

        if ($isClientError) {
            return self::formatBody($status, 'BAD_REQUEST', 'The request is not valid.');
        }

        return self::formatBody(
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

    /** @return array{status: int, code: string, message: string} */
    private static function formatBody(int $status, string $code, string $message): array
    {
        return ['status' => $status, 'code' => $code, 'message' => $message];
    }
}
