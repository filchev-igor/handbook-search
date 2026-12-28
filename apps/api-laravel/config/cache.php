<?php

declare(strict_types=1);

// Laravel keeps its cache in a database table by default, and this app may not write to the database.
return [
    'default' => 'array',
];
