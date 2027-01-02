<?php

declare(strict_types=1);

return [
    // A PHP process keeps its connections to the providers open for its next calls and requests (decision 140).
    // false brings a new connection for every call back.
    'is_shared' => env('SHARE_PROVIDER_CONNECTIONS', true),
];
