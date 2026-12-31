<?php

declare(strict_types=1);

use App\Http\ErrorResponder;
use App\Http\Middleware\AssignRequestId;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\HandleCors;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(api: __DIR__.'/../routes/api.php')
    ->withMiddleware(function (Middleware $middleware): void {
        // Laravel allows every website to call /api by default; the web app uses its own address (decision 54).
        $middleware->remove(HandleCors::class);
        // The first of all, so an unknown route and a refused body have an id too.
        $middleware->prepend(AssignRequestId::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(fn (Throwable $exception) => ErrorResponder::respond($exception));
    })
    ->create();
