# Answer evals: handbook, 5 parts

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-30 |
| 2 | Backend | laravel |
| 3 | Database | handbook |
| 4 | Questions | questions-v2 |
| 5 | Answers | `gemini-3.5-flash-lite`, prompt `answer-v2` |
| 6 | Judge | `gemini-3.8-flash`, prompt `judge-v1` |
| 7 | Parts for the model, at most | 5 |
| 8 | Relevance threshold | 0.65 |
| 9 | Run | 1 |

| # | Covered questions | Easy | Hard | All |
| --- | --- | --- | --- | --- |
| 1 | **Correct: every key fact, no contradiction** | 35 of 40 (87.5%) | 9 of 16 (56.3%) | 44 of 56 (78.6%) |
| 2 | Key facts stated, average | 92.9% | 61.5% | 83.9% |
| 3 | Refused by mistake | 1 of 40 (2.5%) | 3 of 16 (18.8%) | 4 of 56 (7.1%) |
| 4 | Not correct, the page was not among the parts (search) | 1 of 40 (2.5%) | 3 of 16 (18.8%) | 4 of 56 (7.1%) |
| 5 | Not correct, the page was among the parts (model) | 4 of 40 (10.0%) | 4 of 16 (25.0%) | 8 of 56 (14.3%) |
| 6 | Answers without a claim that is not in the parts | 39 of 39 (100.0%) | 13 of 13 (100.0%) | 52 of 52 (100.0%) |

The judge compares an answer with the key facts and, apart from that, with the parts the model saw. A question that needs two pages counts as "page among the parts" only when both are there. The page can be there without the right part of it.

| # | Questions the handbook does not answer | Refused | By the threshold | By the model | Answered |
| --- | --- | --- | --- | --- | --- |
| 1 | Close in topic | 7 of 7 (100.0%) | 0 | 7 | 0 |
| 2 | Far | 2 of 2 (100.0%) | 2 | 0 | 0 |

| # | Cost and time | Value |
| --- | --- | --- |
| 1 | One answer, average | 0.00046 USD |
| 2 | All answers | 0.02879 USD |
| 3 | The judge | 0.07615 USD |
| 4 | First text, average | 1.4 s |
| 5 | Whole answer, average | 1.5 s |

## Covered questions without a correct answer: 12

| # | Question | Group | Result | Error of | Missing facts | Contradictions | Answer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | dedicated-log-retention | easy | incomplete or wrong | model | Older logs in S3 are not accessible to Support (The answer does not mention that older logs stored in S3 are not accessible to Support.) | - | Support can look at logs that are retained for 7 days in OpenSearch. |
| 2 | namesquatting-many-owners | easy | refused by the model | search | - | - | - |
| 3 | downtime-credit-rules | easy | incomplete or wrong | model | The compensation is a credit, applied to the next invoice by default (The answer does not state that the compensation is applied to the next invoice by default.) | - | Credits are available when monthly uptime falls below 99.9% for eligible Ultimate customers on GitLab.com or GitLab Dedicated (with a new or renewed subscription start date after 2025-12-01, or a documented exception in their org notes). The customer must submit the claim within 30 days after the affected month ends, and only after the affected month has ended. |
| 4 | time-off-buddy-ownership | easy | incomplete or wrong | model | The buddy reviews the tickets each day and acts when one needs attention (The answer fails to mention that the buddy reviews the tickets each day.) | - | No, your buddy is not expected to take over your tickets while you are out. Instead, they serve as the interim DRI to review and progress tickets as needed, which may include finding another resource, communicating with the customer, or alerting a manager. |
| 5 | nfr-license-owner | easy | incomplete or wrong | model | The support team is no longer needed for it (The answer does not mention that the support team is no longer needed.) | - | Ecosystem Operations manages the process for partner NFR licenses now. |
| 6 | suspicious-client | hard | refused by the model | model | - | - | - |
| 7 | ase-holiday-and-outage | hard | incomplete or wrong | search | Catch up on what happened and contact the customer to discuss the next steps (The answer does not state that you should catch up on what happened and contact the customer to discuss next steps.) | - | At least two weeks in advance of your time off, you must find people to cover for you during the full length of that time. The provided sources do not mention what to do if they had an outage while you were away. |
| 8 | no-sign-in-four-hours | hard | incomplete or wrong | search | After more than 3 hours without a clear resolution, consider an Account Escalation (The answer does not mention considering an Account Escalation after more than 3 hours without a clear resolution.)<br>The decision is made together with the Support Leader on the Hook (SLOTH) (The answer does not mention that the decision is made together with the Support Leader on the Hook (SLOTH).) | - | Yes, this counts as an emergency because all users are unable to login, which makes the instance unusable. What comes next is not covered by the sources. |
| 9 | end-of-day-handover | hard | refused by the model | model | - | - | - |
| 10 | blind-sick-with-ticket | hard | incomplete or wrong | model | Hand the ticket over to someone else (The answer does not mention handing the ticket over to someone else.)<br>Leave a summary with the OOO Ticket Summary macro (The answer does not mention leaving a summary with the OOO Ticket Summary macro.) | - | If you are sick, page the on-call Support Manager as soon as you know you will be out on a weekend. The sources do not provide instructions for handling urgent tickets if you fall sick on a weekday. |
| 11 | blind-swearing-customer | hard | refused by the model | search | - | - | - |
| 12 | blind-costly-bug | hard | incomplete or wrong | model | The Product team prioritizes the issues, not Support (The answer mentions that the Product and infrastructure teams prioritize issues, but fails to state that Support does not have control or does not prioritize them.) | - | The Product and infrastructure teams will prioritize the issues as needed. |

## Answered, though the handbook does not cover it: 0

| # | Question | Group | Answer |
| --- | --- | --- | --- |

## Claims that are not in the parts: 0

| # | Question | Group | Claim | Reason |
| --- | --- | --- | --- | --- |

## Every question

| # | Question | Group | Result | Key facts | Claims not in the parts | Cut off | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | easy | correct | 100.0% | 0 | no | 1.9 s |
| 2 | unlock-code-validity | easy | correct | 100.0% | 0 | no | 1.6 s |
| 3 | 2fa-who-files | easy | correct | 100.0% | 0 | no | 1.8 s |
| 4 | 2fa-free-user | easy | correct | 100.0% | 0 | no | 1.9 s |
| 5 | dedicated-log-retention | easy | incorrect | 50.0% | 0 | no | 1.4 s |
| 6 | dedicated-log-tagging | easy | correct | 100.0% | 0 | no | 1.5 s |
| 7 | account-on-hold | easy | correct | 100.0% | 0 | no | 1.5 s |
| 8 | retro-format | easy | correct | 100.0% | 0 | no | 1.5 s |
| 9 | deleted-container-images | easy | correct | 100.0% | 0 | no | 1.5 s |
| 10 | ooo-high-severity | easy | correct | 100.0% | 0 | no | 1.7 s |
| 11 | ticket-lifecycle-phases | easy | correct | 100.0% | 0 | no | 1.9 s |
| 12 | dmca-address | easy | correct | 100.0% | 0 | no | 1.6 s |
| 13 | namesquatting-who | easy | correct | 100.0% | 0 | no | 1.4 s |
| 14 | namesquatting-many-owners | easy | refused | 0.0% | 0 | no | 1.4 s |
| 15 | downtime-credit-rules | easy | incorrect | 66.7% | 0 | no | 1.8 s |
| 16 | lost-email-free-user | easy | correct | 100.0% | 0 | no | 1.4 s |
| 17 | very-breached-definition | easy | correct | 100.0% | 0 | no | 1.5 s |
| 18 | logs-after-upgrade | easy | correct | 100.0% | 0 | no | 1.6 s |
| 19 | mentee-preparation | easy | correct | 100.0% | 0 | no | 1.5 s |
| 20 | weekly-ticket-review | easy | correct | 100.0% | 0 | no | 1.6 s |
| 21 | time-off-buddy-ownership | easy | incorrect | 50.0% | 0 | no | 1.7 s |
| 22 | onboarding-pairing | easy | correct | 100.0% | 0 | no | 1.5 s |
| 23 | module-maintainer-effort | easy | correct | 100.0% | 0 | no | 1.6 s |
| 24 | gratis-support-limits | easy | correct | 100.0% | 0 | no | 1.5 s |
| 25 | failed-jobs-minutes | easy | correct | 100.0% | 0 | no | 1.4 s |
| 26 | hackerone-license | easy | correct | 100.0% | 0 | no | 1.6 s |
| 27 | nfr-license-owner | easy | incorrect | 50.0% | 0 | no | 1.4 s |
| 28 | weekend-license-scope | easy | correct | 100.0% | 0 | no | 1.5 s |
| 29 | self-managed-trial-extension | easy | correct | 100.0% | 0 | no | 1.6 s |
| 30 | duo-trial-downgrade | easy | correct | 100.0% | 0 | no | 1.5 s |
| 31 | ase-capacity | easy | correct | 100.0% | 0 | no | 1.9 s |
| 32 | ase-purchase | easy | correct | 100.0% | 0 | no | 1.5 s |
| 33 | star-sla-breach | easy | correct | 100.0% | 0 | no | 1.6 s |
| 34 | ai-article-review | easy | correct | 100.0% | 0 | no | 1.5 s |
| 35 | docs-or-article | easy | correct | 100.0% | 0 | no | 1.6 s |
| 36 | toolbox-change | easy | correct | 100.0% | 0 | no | 1.4 s |
| 37 | upgrade-call | easy | correct | 100.0% | 0 | no | 1.4 s |
| 38 | us-government-hours | easy | correct | 100.0% | 0 | no | 1.7 s |
| 39 | priority-after-silence | easy | correct | 100.0% | 0 | no | 1.7 s |
| 40 | ip-ban-duration | easy | correct | 100.0% | 0 | no | 1.4 s |
| 41 | suspicious-client | hard | refused | 0.0% | 0 | no | 1.3 s |
| 42 | log-in-team-chat | hard | correct | 100.0% | 0 | no | 1.6 s |
| 43 | lost-container-fix | hard | correct | 100.0% | 0 | no | 1.4 s |
| 44 | standby-site-drill | hard | correct | 100.0% | 0 | no | 1.6 s |
| 45 | missed-goals | hard | correct | 100.0% | 0 | no | 1.7 s |
| 46 | lost-project-email | hard | correct | 100.0% | 0 | no | 1.6 s |
| 47 | company-user-deletion | hard | correct | 100.0% | 0 | no | 1.5 s |
| 48 | ase-holiday-and-outage | hard | incorrect | 50.0% | 0 | no | 1.5 s |
| 49 | angry-works-as-designed | hard | correct | 100.0% | 0 | no | 1.6 s |
| 50 | no-sign-in-four-hours | hard | incorrect | 33.3% | 0 | no | 1.5 s |
| 51 | end-of-day-handover | hard | refused | 0.0% | 0 | no | 1.3 s |
| 52 | court-and-id-number | hard | correct | 100.0% | 0 | no | 1.5 s |
| 53 | blind-sick-with-ticket | hard | incorrect | 0.0% | 0 | no | 1.5 s |
| 54 | blind-swearing-customer | hard | refused | 0.0% | 0 | no | 1.4 s |
| 55 | blind-costly-bug | hard | incorrect | 0.0% | 0 | no | 1.5 s |
| 56 | blind-wrong-answer | hard | correct | 100.0% | 0 | no | 2.0 s |
| 57 | none-personal-phone | close | refused | - | 0 | no | 1.4 s |
| 58 | none-salary | close | refused | - | 0 | no | 1.4 s |
| 59 | none-notice-period | close | refused | - | 0 | no | 1.4 s |
| 60 | none-ultimate-price | close | refused | - | 0 | no | 1.4 s |
| 61 | none-parental-leave | close | refused | - | 0 | no | 1.3 s |
| 62 | none-laptop-model | close | refused | - | 0 | no | 1.3 s |
| 63 | none-founders | close | refused | - | 0 | no | 1.3 s |
| 64 | none-bread | far | refused | - | 0 | no | 0.7 s |
| 65 | none-world-cup | far | refused | - | 0 | no | 0.6 s |
