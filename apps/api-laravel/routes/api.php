<?php

declare(strict_types=1);

use App\Http\Controllers\AskController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\SearchController;
use App\Http\Middleware\RequireJson;
use Illuminate\Support\Facades\Route;

// Laravel puts /api before every path of this file.
Route::get('/health', HealthController::class);
Route::post('/search', SearchController::class)->middleware(RequireJson::class);
Route::post('/ask', AskController::class)->middleware(RequireJson::class);
