---
paths:
  - "apps/api-laravel/**/*.php"
---

# PHP and Laravel rules

- Every new PHP file starts with `declare(strict_types=1);`. Parameters, properties and return types are always typed.
- Follow PSR-12; run Pint on changed files only (`pint --dirty`) before committing, so starter files are not reformatted. Do not rewrite untouched framework files.
- Controllers stay thin: validate with a Form Request, call a service, return a response. Business logic lives in `app/Services/`.
- Constructor property promotion and `readonly` where the value does not change. Data passed between layers is a typed DTO, not an array.
- Responses go through API Resources (`app/Http/Resources/`), not raw models, unless the project's API contract says otherwise.
- Eloquent for ordinary reads and writes, the Query Builder for complex filters, `DB::select` with bindings for queries Eloquent cannot express. No raw SQL with interpolated input. Avoid N+1 with `with()`.
- Models keep `$fillable` explicit; never `$guarded = []`.
- Interfaces in `app/Contracts/` (PHP has no `type`), bound in `AppServiceProvider`, so tests can swap the implementation.
- External calls go through the `Http` client with `timeout()` and `retry()` on 429 and 5xx only.
- Cache keys and TTLs are class constants. Time comes from `now()` (tests freeze it with `$this->travelTo()`), never `time()` or `new DateTime()`.
- Writes that may happen at the same time use atomic operations (Redis `HINCRBY`, an `upsert` that adds to the stored value, `DB::raw('views + ?')` with bindings), and are safe to repeat.
- Background work is a queued job or a scheduled command in `routes/console.php`; it is idempotent. Long-running workers (`schedule:work`, `queue:work`) I run in a separate terminal.
- Public endpoints get `throttle` middleware.
- (if the schema is managed outside Laravel, e.g. by Flyway) Laravel has no migrations: remove the default ones and never run `artisan migrate`; models only read the existing tables.
- (if the project streams responses) `response()->stream(...)` (or `response()->eventStream()` if the installed version has it) with SSE headers, flushing each event and stopping when the client disconnects.
- (if the project uses Redis) Through `Illuminate\Support\Facades\Redis` with the configured client; key names are class constants.
- Static analysis: PHPStan with Larastan; fix its errors, do not add them to a baseline without asking.

## Modern PHP 8
- The PHP version is the current stable one, checked when the app is created and written to `docs/decisions.md`; use only features of that version.
- `enum` (backed when stored or sent) instead of string or int constants for a fixed set of values.
- `match` instead of `switch`; it returns a value and compares strictly.
- `readonly` classes or properties for DTOs and value objects; constructor property promotion.
- Short closures `fn ($item) => $item->id` for one-expression callbacks; `function () use (...) { ... }` only when the body needs several lines.
- First-class callable syntax (`$this->format(...)`, `strlen(...)`) instead of string callables.
- Named arguments where they make a call clearer (several booleans or optional values).
- Nullsafe operator `?->` instead of nested null checks; union and nullable types instead of docblock types.
- Property hooks and asymmetric visibility (`public private(set)`) only if the installed version has them; explain them the first time.
- No dynamic properties; every property is declared and typed.
- Explain Laravel-specific choices in plain words: I know Laravel less than Node.
