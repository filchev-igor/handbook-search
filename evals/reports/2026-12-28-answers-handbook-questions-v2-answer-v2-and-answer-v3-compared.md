# Answer evals: answer-v2 and answer-v3

2026-12-28, database `handbook`, questions-v2, answers by `gemini-3.5-flash-lite` with 5 parts, judge `gemini-3.8-flash` (`judge-v1`). The numbers are the sum of 2 runs of each prompt.

| # | Metric | answer-v2 | answer-v3 |
| --- | --- | --- | --- |
| 1 | **Correct answers** | 91 of 112 (81.3%) | 94 of 112 (83.9%) |
| 2 | Correct answers in each run | 45, 46 | 47, 47 |
| 3 | Key facts stated, average | 86.2% | 87.5% |
| 4 | Refused by mistake | 8 | 5 |
| 5 | Not correct: search | 8 | 8 |
| 6 | Not correct: model | 13 | 10 |
| 7 | Answers with a claim that is not in the parts | 0 | 0 |
| 8 | Refused, close in topic | 14 of 14 (100.0%) | 14 of 14 (100.0%) |
| 9 | Refused, far | 4 of 4 (100.0%) | 4 of 4 (100.0%) |
| 10 | One answer, average | 0.00046 USD | 0.00054 USD |
| 11 | First text, average | 1.0 s | 1.0 s |
| 12 | Whole answer, average | 1.1 s | 1.1 s |

The rule, fixed before the runs: answer-v3 only with at least 4 more correct answers, no fewer refusals of the close questions and at most 1 more answer with an invented claim. Here: 3, 0 and 0, so **answer-v2**.

## Questions with another result: 4

| # | Question | answer-v2 | answer-v3 |
| --- | --- | --- | --- |
| 1 | How far back can Support look in the logs of a GitLab Dedicated tenant? | incorrect, incorrect | correct, correct |
| 2 | Why are all new tickets of one customer rejected with a message to contact their sales rep? | correct, incorrect | correct, correct |
| 3 | A client insists that we sign in to their own server and keeps rushing us. It feels wrong. Do I tell them so? | refused, refused | incorrect, refused |
| 4 | My day is ending and I hold a ticket from another part of the world. Is there time set aside for passing it on, and how do I do it? | refused, refused | incorrect, incorrect |
