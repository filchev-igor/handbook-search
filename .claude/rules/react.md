---
paths:
  - "apps/web/**/*.tsx"
  - "apps/web/src/ui/**"
---

# React rules (with TanStack Query)

React-specific rules; the general web rules are in `web.md`.

## Folders of the web app's `src`
- `ui/components/` (with `pages/<Name>Page/`, `Header/`, `shared/` as in `web.md`), `ui/hooks/`, `ui/hooks/api/` (hooks that talk to the server: one hook for one action or one question), `ui/api/`, `ui/context/`, `ui/utils/`, `ui/constants.ts`.
- Imports: relative only inside the same folder; everything else through `@/` (= `src/`).

## Components
- Arrow functions; the body in braces with `return (...)`. No `React.FC`.
- Props: with 1–2 props, typed inline in the parameters (`({ answer }: { answer: string }) => ...`); with 3 or more, a short `type` at the top of the file.
- `children` is always the last prop, in the type and in the destructuring. One expected element is `ReactElement`; `ReactNode` only where text or several nodes are allowed.
- Order inside a component or a hook: 1) a `useState` or constant that a hook needs for its arguments; 2) the hooks that bring state or behaviour (`useNavigate`, `useToast`); 3) `useState` and `useRef`; 4) values computed from props, state and hooks (`useMemo` included); 5) functions; 6) `useEffect`s; 7) `return`. Blocks separated by an empty line.
- Presentational components get data through props and do not fetch; hooks fetch.

## Hooks
- A hook is one file in `ui/hooks/`; its short constants stay in it (name starts with the topic of the hook). When a constant takes several lines or the constants are longer than the logic, the hook gets a folder (`hooks/useAskQuestion/useAskQuestion.ts` + `constants.ts`). A constant used by several hooks or components goes to `ui/constants.ts`.
- A hook that returns several values returns an object with named fields (`{ answer, sources, isStreaming, error, handleQuestionAsk, handleStreamStop }`), its shape a named `type`; the caller renames in the destructuring when needed. A function returned for a user action is a handler, so the component passes it straight to `onClick` without a wrapper.

## Context
- `ui/context/<Name>Context.tsx`: the context object and its provider, one provider per file, put around `App` in `main.tsx`. The hook that reads it is `use<Name>` in `ui/hooks/` and throws when there is no provider above. A context holds what the whole page needs; what a parent decides for a child stays a prop. A component that takes a value only to pass it down is prop drilling: read it from the context instead.

## Server state and streaming (TanStack Query)
- What the page reads again and again is a `useQuery`; what the person asks the server to do is a `useMutation` (or the streamed query helper of the installed version for a streamed request; check its docs before choosing). The client is made once in `main.tsx` with `retry: false`: the page decides what a failure means.
- An SSE stream from a POST endpoint is read with `fetch` and a `ReadableStream` reader, because `EventSource` supports only GET. Cancellation uses the `AbortSignal` TanStack Query passes (or an `AbortController` outside it): a new question, the Stop button or unmount aborts the previous request. Explain where the abort happens, even when the library does it.
- Render the answer as text (or through a safe markdown renderer with HTML disabled, after my OK on the package).

## Tests
- Two Vitest projects: `unit` (Node: pure functions) and `ui` (jsdom: `ui/hooks`, `ui/context`, `ui/components`); the `test` script runs both. The folder decides the environment; in `ui/components` the extension does: `.test.tsx` runs in `ui`, `.test.ts` (the `utils.ts` of a component) in `unit`.
- A test of a hook with a query or a mutation puts `QueryClientProvider` around it (`createTestQueryClient` and `Providers` in `apps/web/src/ui/testUtils.tsx`).
- The stream is tested with a fake `fetch` that returns a `ReadableStream` of SSE events; cancellation by aborting mid-stream.
