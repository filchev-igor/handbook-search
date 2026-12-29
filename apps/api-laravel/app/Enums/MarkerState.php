<?php

declare(strict_types=1);

namespace App\Enums;

/** Whether an answer begins with a marker. */
enum MarkerState
{
    /** Decorations a model may put before the marker: **NOT_COVERED** or `NOT_COVERED`. */
    private const string DECORATION = " \n\r\t*`\"'";

    case Found;
    /** The text is still too short to tell. */
    case Possible;
    case Absent;

    /** The text arrives in pieces ("NOT", "_COV", "ERED"), so for a while the only honest reply is Possible. */
    public static function detect(string $text, string $marker): self
    {
        $beginning = ltrim($text, self::DECORATION);

        return match (true) {
            str_starts_with($beginning, $marker) => self::Found,
            str_starts_with($marker, $beginning) => self::Possible,
            default => self::Absent,
        };
    }
}
