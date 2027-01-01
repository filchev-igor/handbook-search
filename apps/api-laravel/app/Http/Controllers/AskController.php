<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\AnswerStream;
use App\Http\Requests\AskRequest;
use App\Services\CachedAskService;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class AskController
{
    private const array HEADERS = [
        'Content-Type' => 'text/event-stream; charset=utf-8',
        'Cache-Control' => 'no-cache',
        // Nginx would collect the answer and send it in large pieces; this header is for Nginx, the client does not get it.
        'X-Accel-Buffering' => 'no',
    ];

    public function __invoke(AskRequest $request, CachedAskService $askService, AnswerStream $answerStream): StreamedResponse
    {
        // The search runs here, before the status is sent, so its failure is a normal 503.
        $events = $askService->ask($request->getQuestion());

        return response()->stream(fn () => $answerStream->send($events), headers: self::HEADERS);
    }
}
