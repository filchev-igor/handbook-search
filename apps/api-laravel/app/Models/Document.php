<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A page of the handbook. Read only: api-node writes the table, Flyway owns its schema.
 *
 * @property int $id
 * @property string $title
 * @property string $url
 */
final class Document extends Model
{
    /** Nothing may be filled: this app never writes. */
    protected $fillable = [];
}
