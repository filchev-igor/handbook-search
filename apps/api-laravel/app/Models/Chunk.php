<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A part of a page. Read only: api-node writes the table, Flyway owns its schema.
 *
 * @property int $id
 * @property int $document_id
 * @property string $heading_path
 * @property string $content
 * @property-read Document $document
 */
final class Chunk extends Model
{
    public $timestamps = false;

    /** Nothing may be filled: this app never writes. */
    protected $fillable = [];

    /** @return BelongsTo<Document, $this> */
    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }
}
