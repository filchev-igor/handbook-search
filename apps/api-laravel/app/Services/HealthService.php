<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

final class HealthService
{
    /** Never throws: the reason of a failure goes to the log, because it can hold hosts or user names. */
    public function isDatabaseUp(): bool
    {
        try {
            DB::select('SELECT 1');

            return true;
        } catch (Throwable $exception) {
            Log::error('health check failed', ['reason' => $exception->getMessage()]);

            return false;
        }
    }
}
