<?php

declare(strict_types=1);

namespace App\Http;

use App\Data\AnswerText;
use App\Data\AskDone;
use App\Data\LlmModel;
use Generator;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Writes an answer as Server-Sent Events in the format of contract/openapi.yaml.
 * PHP-FPM learns that the client left only from a failed write. So while the model is silent, a comment is written now and
 * then; without it a paid call would go on for nobody.
 */
final readonly class AnswerStream
{
    private const float HEARTBEAT_INTERVAL_SECONDS = 0.5;

    private const int NS_PER_SECOND = 1_000_000_000;

    /** A comment of SSE: every client ignores it. */
    private const string HEARTBEAT = ":\n\n";

    private const int NS_PER_MS = 1_000_000;

    public function __construct(
        private bool $isUsageExposed,
        private LlmModel $model,
    ) {}

    /**
     * Whatever happens, a client that is still there gets exactly one last event, and nothing after it.
     * When it returns early, the caller drops the generator, and that closes the call of the model.
     *
     * @param  Generator<int, AnswerText|AskDone|null>  $events
     */
    public function send(Generator $events): void
    {
        // By default PHP kills the script at the first failed write, without a line in the log. We stop by ourselves.
        ignore_user_abort(true);

        try {
            $this->sendEvents($events);
        } catch (Throwable $exception) {
            report($exception);
            $this->writeEvent('error', ErrorResponder::createBody($exception));
        }
    }

    /** @param Generator<int, AnswerText|AskDone|null> $events */
    private function sendEvents(Generator $events): void
    {
        // The search is already done; the model is called when the first event is read.
        $startedAt = hrtime(true);
        // Null: nothing was written yet. The first silence of the model gets a heartbeat at once, because the client may have
        // left during the search, and it takes two writes to find that out (the first one only makes Nginx refuse).
        $lastWriteAt = null;

        foreach ($events as $event) {
            if ($event instanceof AskDone) {
                $this->sendDone($event);

                return;
            }

            if ($event !== null) {
                $this->writeEvent('token', ['text' => $event->text]);
                $lastWriteAt = hrtime(true);
            } elseif ($this->isHeartbeatDue($lastWriteAt)) {
                $this->write(self::HEARTBEAT);
                $lastWriteAt = hrtime(true);
            }

            if (connection_aborted() === 1) {
                // The provider never told the tokens, so there is no price. The same fields as in api-node.
                Log::info('client left before the end of the answer', [
                    'provider' => $this->model->provider,
                    'model' => $this->model->model,
                    'elapsedMs' => intdiv(hrtime(true) - $startedAt, self::NS_PER_MS),
                ]);

                return;
            }
        }
    }

    private function isHeartbeatDue(int|float|null $lastWriteAt): bool
    {
        $intervalNs = self::HEARTBEAT_INTERVAL_SECONDS * self::NS_PER_SECOND;

        return $lastWriteAt === null || hrtime(true) - $lastWriteAt >= $intervalNs;
    }

    private function sendDone(AskDone $done): void
    {
        // Without the question and the answer: people may write personal things. The same fields as in api-node.
        Log::info('answer done', [
            'topScore' => $done->topScore,
            'answer' => $done->usage === null ? null : get_object_vars($done->usage),
            'isCached' => $done->isCached,
            'isCovered' => $done->isCovered,
            'isCutOff' => $done->isCutOff,
            'sourceCount' => count($done->sources),
        ]);
        $this->writeEvent('done', $this->createDoneContent($done));
    }

    /**
     * The fields are named one by one, so the price and the times of the log never reach the client.
     *
     * @return array<string, mixed>
     */
    private function createDoneContent(AskDone $done): array
    {
        $content = ['isCovered' => $done->isCovered, 'isCutOff' => $done->isCutOff, 'sources' => $done->sources];

        if (! $this->isUsageExposed) {
            return $content;
        }

        $usage = $done->usage === null ? null : [
            'provider' => $done->usage->provider,
            'model' => $done->usage->model,
            'promptVersion' => $done->usage->promptVersion,
            'inputTokens' => $done->usage->inputTokens,
            'outputTokens' => $done->usage->outputTokens,
        ];

        return [...$content, 'usage' => $usage];
    }

    /** @param array<string, mixed> $content */
    private function writeEvent(string $name, array $content): void
    {
        // JSON writes a line break as \n, so the data is always one line, as SSE needs.
        $json = json_encode($content, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        $this->write("event: {$name}\ndata: {$json}\n\n");
    }

    /** Past the buffer of PHP (output_buffering) and to Nginx at once. */
    private function write(string $message): void
    {
        echo $message;

        if (ob_get_level() > 0) {
            ob_flush();
        }

        flush();
    }
}
