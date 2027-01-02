---
paths:
  - "apps/web/**/*.tsx"
  - "apps/web/**/*.css"
  - "apps/web/index.html"
---

# UX and design rules (web)

Design goal: a calm, clear page that a new user understands in five seconds. First a plain working page, then a separate design step. A new look or restyle is chosen with the design-picker skill: live numbered variants on light and dark, in rounds, until every part is picked; never ship a look that was not picked.

## Nielsen's 10 heuristics applied to this page
1. Visibility of system status: show "Searching the handbook…" before the first token, a typing indicator while streaming, and when the answer is done.
2. Match with the real world: plain words ("The handbook doesn't cover this"), not "score below threshold"; sources show page titles, not ids.
3. User control and freedom: a Stop button while streaming; the question stays editable, but Enter sends nothing until the answer is stopped or done, so one action never means two things.
4. Consistency and standards: one primary button style, links look like links, the same spacing scale everywhere.
5. Error prevention: the Ask button is disabled for an empty or too long question; the character limit is shown near the limit.
6. Recognition rather than recall: 3–4 example questions on the empty page; recent questions of this session are listed.
7. Flexibility and efficiency: Enter sends, Shift+Enter adds a line; the question box is the first stop of Tab. No shortcut of a single character (WCAG 2.1.4).
8. Aesthetic and minimalist design: one column, generous whitespace, the answer is the focus; no decoration that carries no meaning.
9. Help users recognise and recover from errors: say what happened and what to do ("Couldn't reach the server. Try again.") with a Retry button; keep the question.
10. Help and documentation: one short line under the box on what the tool knows (the GitLab Handbook, sections X) and that answers link to sources.

## Also
- Accessibility to WCAG 2.2 AA: contrast, labels, focus order and visible focus, `aria-live="polite"` on the answer, the whole flow works with the keyboard, respects `prefers-reduced-motion`.
- Responsive: works from 360 px wide phones to desktop; the question box stays reachable on mobile.
- Trust: each claim in the answer links to its source; a small note that answers can be wrong and the source is the truth.
- Feedback: thumbs up/down on each answer, logged with the question (useful later for evals).
- Performance: no layout shift while tokens stream; Lighthouse accessibility and best practices at 90+ (measured on the production build over HTTPS, with the numbers in the PR).
- States to design and check: empty, typing, searching, streaming, done with sources, not covered, error, rate-limited.
