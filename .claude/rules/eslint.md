---
paths:
  - "**/eslint.config.*"
  - "**/package.json"
---

# ESLint: which rules of `code-style.md` it enforces

ESLint flat config (ESLint 10: eslint-plugin-unicorn 81 needs it) in the repository root, shared by all TypeScript apps of the repository. Packages (each added after my OK, as the plan of stage 1 lists them): `eslint`, `typescript-eslint`, `eslint-config-prettier`, `eslint-plugin-unicorn`, `eslint-plugin-simple-import-sort`; for the web also `eslint-plugin-react-hooks`. `eslint-plugin-react` and `eslint-plugin-jsx-a11y` wait until they support ESLint 10 (decision 53). Check each rule name against the installed version before writing the config.

| Rule in `code-style.md` | ESLint rule |
| --- | --- |
| arrow functions only (generators as function expressions) | `func-style: ["error", "expression"]` (allows `const name = async function* () {}`), `prefer-arrow-callback` |
| a named function has braces and `return` | `arrow-body-style` is not used for this (it cannot tell short callbacks apart): kept by review |
| `type`, not `interface` | `@typescript-eslint/consistent-type-definitions: ["error", "type"]` |
| `Type[]`, not `Array<Type>` | `@typescript-eslint/array-type: ["error", { default: "array" }]` |
| no `any` | `@typescript-eslint/no-explicit-any`, `no-unsafe-*` from the type-checked config |
| the body of an `if` in braces | `curly: ["error", "all"]` |
| no nested ternary | `no-nested-ternary` |
| at most two parameters | `max-params: ["error", 2]` |
| no expression inside a call | `no-restricted-syntax`: a calculation, a ternary, `&&` / `\|\|` / `??` or a template string with values as an argument. A call inside a call is kept by review (zod chains are fine) |
| all parameters in one object | `no-restricted-syntax`: a destructured object next to another parameter. An object that is not destructured is kept by review |
| a long callback is a named function | `no-restricted-syntax`: a callback with more than one statement (it counts statements, not lines); off in tests |
| no change of an existing object | `no-restricted-syntax`: an assignment to a field. Methods such as `push` are kept by review |
| a loop shows its limit | `no-restricted-syntax`: a `for` without a condition; `while (true)`: `@typescript-eslint/no-unnecessary-condition` from the strict config |
| booleans start with `is`, `has`, `are` | `@typescript-eslint/naming-convention` for `variable`, `parameter`, `property` with `types: ["boolean"]` and `prefix: ["is", "has", "are"]` |
| no abbreviations | `unicorn/name-replacements` (called `prevent-abbreviations` before eslint-plugin-unicorn 81) with `e`, `i`, `props` and `utils` allowed and library names in the allow list |
| numeric separators from 1000 | `unicorn/numeric-separators-style` (`onlyIfContainsSeparator: false`, minimum digits 4) |
| empty line before a guard `if`, `try`, `return` | `padding-line-between-statements` for `if`, `try` and `return` after other statements (partial) |
| import order | `simple-import-sort/imports` |
| no `console.log` in the logic | `no-console` (off for `src/scripts/`) |
| no floating promises | `@typescript-eslint/no-floating-promises` |
| hooks rules | `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps` |
| accessibility basics | none yet (decision 53): tests find elements by role, Lighthouse in stage 9 |
| file length about 120 lines | `max-lines: ["warn", { max: 150, skipBlankLines: true, skipComments: true }]` (a warning: a sign to suggest a refactor) |

Kept by review (ESLint cannot check them well): positive names, `handle` / `on` naming, the order of a file and of a component, no call inside a call, descriptive names, where files live, `styles.ts` and `constants.ts`, the `Card` rule.

When a review keeps finding the same mistake that a rule could catch, propose the rule (with its name) instead of a new line in the rules.
