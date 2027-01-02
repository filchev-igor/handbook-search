# Code style (all projects, agreed in code review)

## TypeScript
- Arrow functions only (`const name = (...) => { ... }`). A named function has its body in braces with an explicit `return`; only short inline callbacks (`items.map((item) => item.id)`) stay as expressions.
- The one exception: generators (`function*`, `async function*`), because JavaScript has no arrow generator. Write them as a function expression in a constant (`const readAnswerStream = async function* ({ question, signal }: AskOptions) { ... }`), never as a function declaration. Use an async generator for a sequence of values over time (a stream, pages of an API); use `async`/`await` for one value.
- `type` instead of `interface` everywhere. Array types are `Type[]`, not `Array<Type>`.
- A function that is not a component does not write an object type inline: the shape gets a named `type` at the top of the file.
- At most two parameters; with three or more, one object destructured in the parameter list, typed by a named `type`.
- When a function takes an object, all its parameters are in that object (`isShortSection({ sectionText, shortLength })`, not `isShortSection(sectionText, shortLength)`). Exception: signatures we do not own (a Fastify handler, an array callback).
- Do not change a field of an existing object: create a new object and put it in the place of the old one.
- A callback longer than 3 lines is a named function. Exception: `describe` and `it` in tests.
- Pure helpers live in `utils/`; a function that goes to the network or the disk is not pure and lives in its own module.
- Types used in several modules live in `types/`; a type used in one module lives in `types.ts` next to it; a type used only inside another type is not exported.
- Imports: relative (`./name`) only for a file in the same folder; everything else through the `@/` alias (= `src/`) of that app or project.
- No `any`. External input (HTTP bodies, env, LLM JSON, files) is validated with zod at the border.

## Order of a file
1. `import`s.
2. Constants, one under another without empty lines; a constant that takes several lines is separated by an empty line. A comment above a constant does not count as a break.
3. After an empty line, the types, with an empty line between every two types.
4. After an empty line, the rest of the code.
- Exception: a constant annotated with a type declared in the same file comes after that type.

## Code style (all languages)
- Separate different steps with an empty line: a guard `if`, a `try` block, reading a result and acting on it each start after an empty line.
- The body of an `if` goes on its own line, in braces.
- A ternary only for a short choice of two small values; with a longer branch, an `if` and a `return` for each branch. Never nested.
- Do not put an expression inside a call (a ternary, a template string, another function's result): put it in a constant with a descriptive name, leave an empty line, use it on the next line. A plain value, a property and a short arrow callback stay in the call.
- A loop shows its limit in the header (`for (let retry = 1; retry <= MAX_RETRIES; retry += 1)`): no `for` without a condition, no `while (true)`.
- A condition or a calculation that is not clear at a glance goes into a named variable, with a comment above it: why it is needed, or an example with numbers.
- External data before and after its check has different names (`rawAnswer`, `ParsedAnswer`); two names never differ only by a capital letter (`answer` and the type `Answer`).
- A name says what the thing is; no vague names (`data`, `normalized`, `known`, `result` alone).
- Parameters and callback arguments are whole words, never single letters. Only `e` for an event and `i` for a loop counter.
- No abbreviations in any name (`request`, `response`, `error`, `directory`, `document`, not `req`, `res`, `err`, `dir`, `doc`), also inside compound names. Exceptions: names we do not own (Node.js, the DOM, a library, an external API), and `props` and `utils`.
- Handlers of a request or an event are named `handle` + thing + action (`handleQuestionAsk`); other functions are named by what they do, without `handle`.
- Booleans (variables, props, state, functions returning a boolean) start with `is`, `has` or `are` only (no `can`, `should`, `did`: `isSubmitAllowed`, not `canSubmit`). DOM or library names (`disabled`) stay, but the value we pass follows the rule (`disabled={!isEnabled}`).
- Names are positive: no `not`, `no`, `un-`, `dis-`, `non-`, `-less`, and no word that only means the opposite of another state (`isEmpty`, `isFailed`, `isStopped`). Name the state that holds and negate it where used (`hasSources`, `if (!hasSources)`). Action names are fine (`onCancel`, `handleStreamStop`).
- Numbers from 1000 up use a separator (`3_500`, `10_000`); ports and identifiers stay as they are. Time values, limits, thresholds and model names are named constants or config (`ANSWER_TIMEOUT_MS`).
- PHP and other languages follow the same naming and step rules, plus their own rules file.

## Backend (any language)
- Input is checked at the border before it reaches the logic. Every error response has one format (status, code, a message for a person), as in the API contract when there is one; never the text of an exception or a stack.
- Config and secrets come only from the environment; at start the program says clearly which setting is missing.
- Logging: a request, a result, a failure with its reason; never secrets, tokens or personal data. One place makes the log; no `console.log` / `dd()` in the logic.
- Calls to other services have a time limit and a limited number of repeats with backoff; a repeated action must be idempotent, or it is not repeated.
