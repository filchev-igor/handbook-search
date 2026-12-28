<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Services\HealthService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

final class HealthController
{
    public function __invoke(HealthService $healthService): JsonResponse
    {
        if ($healthService->isDatabaseUp()) {
            return new JsonResponse(['status' => 'ok', 'database' => 'up']);
        }

        return new JsonResponse(['status' => 'error', 'database' => 'down'], Response::HTTP_SERVICE_UNAVAILABLE);
    }
}
