<?php

declare(strict_types=1);

use App\Http\Controllers\HealthController;
use Illuminate\Support\Facades\Route;

// Laravel puts /api before every path of this file.
Route::get('/health', HealthController::class);
