---
paths:
  - "apps/web/**/*.tsx"
  - "apps/web/**/*.css"
  - "apps/web/index.html"
---

# Web rules (any framework: React, Vue)

General rules for a web front end. Framework rules are in `react.md`; the general code style is in `code-style.md`.

## Where code goes (the same idea in React and Vue)
- The code that talks to the server (`fetch`, reading a stream, checking the answers with zod, the texts of request errors) lives in `api/`. A function that goes to the network is not pure, so it never lives in `utils/`.
- `utils/`: pure functions only, never declared in a component file. Used by one component (or it and its children in the same folder): `utils.ts` in that folder; used from different folders: the shared `utils/`.
- `constants.ts` at the root of the UI code: constants used by several components (created with the first such constant).
- One component per file, PascalCase, multi-word names. A page and everything only it uses lie in its folder `pages/<Name>Page/`; what two or more places use lives in `shared/`; a part moves to `shared/` when a second place needs it.

## Names
- Handlers of a user action or a browser event are named `handle` + thing + action from the user's point of view (`handleQuestionSubmit`, `handleStreamStop`), whether declared in a component, a hook/composable or a util. A prop or an event that carries one is `on` + action in React (`onSubmit`) and a verb event in Vue (`emit('submit')`, `@submit`).
- Our own props and state follow the boolean rule (`isEnabled`, not `disabled` or `isDisabled`); DOM attributes keep their names (`disabled={!isEnabled}` / `:disabled="!isEnabled"`).

## Tailwind
- Tailwind only: no component library (no shadcn/ui, MUI, Vuetify), no inline `style`, no CSS-in-JS. Colours, spacing, radius and fonts come from the theme tokens, not arbitrary values like `w-[37px]`. Dark mode follows the system setting and lives only in the tokens: a colour that differs in the dark theme, borders included, is a token with a second value under `prefers-color-scheme: dark` in `index.css`. No `dark:` in components.
- A component with a long list of classes or a multi-line constant gets a folder named after it with `styles.ts` (class lists) and `constants.ts` (every other constant) beside the main file. Names start with the component name (`ANSWER_PANEL_SOURCE_STYLES`), so they can be found by a project search. Short one-line non-style constants stay in the component file, unless it already has a `constants.ts`.
- A long list of classes that does not change is an upper-case constant ending with `_STYLES`, split into groups by meaning and joined with `join(' ')`. A function that chooses classes by a state lives in the same `styles.ts`, after the constants, named `get` + component + part + `Styles` (`getSourceListItemStyles`).
- Components do not accept a class from outside (`className` / `class`). If one must, first add `tailwind-merge` and a `cn()` helper (after my OK) and use it for every class string of that component. Until then no class helper library (`clsx`, `tailwind-merge`, `cva`).
- A white box with a title (a block, a card) is the shared `Card`, not a copy of its classes. `Card` has slots `icon`, `title` (optional), `headerAction`, `description`, `footer` and the body, and variants `tone` (`default`, `danger`, `warning`), `size` (`normal`, `small`), `padding` (`normal`, `compact`, `none`). A slot a new block needs is added to `Card`, not worked around.

## Page
- Server data is shown as text (`{ }` / `{{ }}`); never `dangerouslySetInnerHTML` or `v-html`. Lists have stable keys (an id, not the index).
- A favicon: a small SVG (viewBox `0 0 64 64`, no text, at most 3 colours, thick lines readable at 16 px) in `assets/favicon.svg`, linked from `index.html`.
- Accessibility: every control has a role and a name; a dialog has `role="dialog"`, `aria-modal`, a name, the focus inside, Tab kept in it, Esc closes it, and the focus goes back to the element that opened it. More in `ux.md`.
- The API base URL comes from config (`VITE_API_BASE_URL`), never hard-coded.
- The size of the built page is watched: the PR says it when the build grows by more than 5%.
