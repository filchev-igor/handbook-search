<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\ConfigChecker;
use Illuminate\Console\Command;

/** Runs before PHP-FPM starts (Dockerfile): PHP loads the app for each request, so it has no start of its own. */
final class CheckConfig extends Command
{
    protected $signature = 'handbook:check-config';

    protected $description = 'Fail with the names of the missing settings';

    public function handle(ConfigChecker $configChecker): int
    {
        $missingSettings = $configChecker->findMissingSettings();

        if ($missingSettings === []) {
            return self::SUCCESS;
        }

        $names = implode(', ', $missingSettings);

        $this->error("Invalid configuration, missing: {$names}");

        return self::FAILURE;
    }
}
