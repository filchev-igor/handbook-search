<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\SearchRequest;
use App\Services\SearchService;
use Illuminate\Http\JsonResponse;

final class SearchController
{
    public function __invoke(SearchRequest $request, SearchService $searchService): JsonResponse
    {
        $results = $searchService->search($request->getSearchQuery(), $request->getLimit());

        return new JsonResponse(['results' => $results]);
    }
}
