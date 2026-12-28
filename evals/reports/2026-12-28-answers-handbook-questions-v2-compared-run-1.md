# Answer evals: 5 parts and 10 parts

2026-12-28, database `handbook`, questions-v2, answers by `gemini-3.5-flash-lite` (`answer-v2`), judge `gemini-3.8-flash` (`judge-v1`), run 1.

| # | Metric | 5 parts | 10 parts |
| --- | --- | --- | --- |
| 1 | **Correct answers** | 45 of 56 (80.4%) | 47 of 56 (83.9%) |
| 2 | Key facts stated, average | 85.7% | 86.9% |
| 3 | Refused by mistake | 4 | 3 |
| 4 | Not correct: search | 4 | 1 |
| 5 | Not correct: model | 7 | 8 |
| 6 | Answers without a claim that is not in the parts | 52 of 52 (100.0%) | 52 of 53 (98.1%) |
| 7 | Refused, close in topic | 7 of 7 (100.0%) | 7 of 7 (100.0%) |
| 8 | Refused, far | 2 of 2 (100.0%) | 2 of 2 (100.0%) |
| 9 | One answer, average | 0.00046 USD | 0.00075 USD |
| 10 | First text, average | 1.0 s | 1.0 s |
| 11 | Whole answer, average | 1.1 s | 1.1 s |

The rule, fixed before the runs: 10 parts only with at least 3 more correct answers and no fewer refusals of the close questions. Here: 2 and 0, so **5 parts**.

## Questions with another result: 7

| # | Question | 5 parts | 10 parts |
| --- | --- | --- | --- |
| 1 | Why are all new tickets of one customer rejected with a message to contact their sales rep? | incorrect | correct |
| 2 | A client insists that we sign in to their own server and keeps rushing us. It feels wrong. Do I tell them so? | refused | incorrect |
| 3 | I am the named engineer of a client. How early do I find a substitute for my holiday, and what do I do if they had an outage while I was away? | incorrect | correct |
| 4 | Nobody at the client can sign in, and we have been on the call for four hours. Does it count as an emergency, and what comes next? | incorrect | correct |
| 5 | My day is ending and I hold a ticket from another part of the world. Is there time set aside for passing it on, and how do I do it? | refused | incorrect |
| 6 | I am sick and cannot finish my shift, but I hold an urgent ticket. What do I do with it? | incorrect | refused |
| 7 | A customer says a bug costs them money every day. Who decides whether it gets fixed sooner? | correct | incorrect |
