# Answer evals: handbook, 10 parts

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Database | handbook |
| 4 | Questions | questions-v2 |
| 5 | Answers | `gemini-3.5-flash-lite`, prompt `answer-v2` |
| 6 | Judge | `gemini-3.8-flash`, prompt `judge-v1` |
| 7 | Parts for the model, at most | 10 |
| 8 | Relevance threshold | 0.65 |
| 9 | Run | 1 |

| # | Covered questions | Easy | Hard | All |
| --- | --- | --- | --- | --- |
| 1 | **Correct: every key fact, no contradiction** | 36 of 40 (90.0%) | 11 of 16 (68.8%) | 47 of 56 (83.9%) |
| 2 | Key facts stated, average | 94.2% | 68.8% | 86.9% |
| 3 | Refused by mistake | 1 of 40 (2.5%) | 2 of 16 (12.5%) | 3 of 56 (5.4%) |
| 4 | Not correct, the page was not among the parts (search) | 1 of 40 (2.5%) | 0 of 16 (0.0%) | 1 of 56 (1.8%) |
| 5 | Not correct, the page was among the parts (model) | 3 of 40 (7.5%) | 5 of 16 (31.3%) | 8 of 56 (14.3%) |
| 6 | Answers without a claim that is not in the parts | 39 of 39 (100.0%) | 13 of 14 (92.9%) | 52 of 53 (98.1%) |

The judge compares an answer with the key facts and, apart from that, with the parts the model saw. A question that needs two pages counts as "page among the parts" only when both are there. The page can be there without the right part of it.

| # | Questions the handbook does not answer | Refused | By the threshold | By the model | Answered |
| --- | --- | --- | --- | --- | --- |
| 1 | Close in topic | 7 of 7 (100.0%) | 0 | 7 | 0 |
| 2 | Far | 2 of 2 (100.0%) | 2 | 0 | 0 |

| # | Cost and time | Value |
| --- | --- | --- |
| 1 | One answer, average | 0.00075 USD |
| 2 | All answers | 0.04716 USD |
| 3 | The judge | 0.11596 USD |
| 4 | First text, average | 1.0 s |
| 5 | Whole answer, average | 1.1 s |

## Covered questions without a correct answer: 9

| # | Question | Group | Result | Error of | Missing facts | Contradictions | Answer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | dedicated-log-retention | easy | incomplete or wrong | model | Older logs in S3 are not accessible to Support (The answer does not mention that older logs in S3 are not accessible to Support.) | - | Logs are retained for 7 days in OpenSearch. If a customer requests logs for a period older than 7 days, a security issue should be created following the Security - log request workflow. |
| 2 | namesquatting-many-owners | easy | refused by the model | search | - | - | - |
| 3 | downtime-credit-rules | easy | incomplete or wrong | model | The compensation is a credit, applied to the next invoice by default (The answer mentions credits, but does not state that they are applied to the next invoice by default.) | - | An eligible Ultimate customer gets credits when GitLab.com monthly uptime falls below 99.9%. They must submit their claim within 30 days after the affected month ends. |
| 4 | nfr-license-owner | easy | incomplete or wrong | model | The support team is no longer needed for it (The answer does not mention that the support team is no longer needed.) | - | Ecosystem Operations manages partner NFR licenses. |
| 5 | suspicious-client | hard | incomplete or wrong | model | Do not tell the customer about the suspicion and continue normal communication (The answer does not state not to tell the customer about the suspicion and to continue normal communication.)<br>Contact the security team in Slack with /security (The answer does not state to contact the security team in Slack with /security.) | - | Customer behavior warning signs of a potentially malicious ticket include excessive urgency or pressure to resolve quickly. The sources do not mention whether you should tell the client that it feels wrong. |
| 6 | end-of-day-handover | hard | incomplete or wrong | model | The cleanup hour at the end of the day is meant for tasks such as initiating rehomes (The answer mentions that each region has a cleanup hour after regional queue hours end, but it does not state that the cleanup hour is meant for tasks such as initiating rehomes.)<br>Use the Support::Rehome::Initiate Rehome macro (The answer instructs to use the 'Handover Ticket Summary' macro instead of the 'Support::Rehome::Initiate Rehome' macro.) | - | Yes, each region has a cleanup hour that comes after their regional queue hours end. To prepare a ticket for handover: 1. Set proper expectations with the customer, being transparent that certain requirements need coordination with the receiving person or region, and ensure the receiving team is informed and aligned before finalizing tasks and timelines. 2. Use the Zendesk `Handover Ticket Summary` macro to include necessary information and unassign the ticket. 3. Set the Zendesk Form Field `Handover Status` to `Need Handover`. 4. CC yourself on the ticket and save it to the `Open` State. |
| 7 | blind-sick-with-ticket | hard | refused by the model | model | - | - | - |
| 8 | blind-swearing-customer | hard | refused by the model | model | - | - | - |
| 9 | blind-costly-bug | hard | incomplete or wrong | model | The Product team prioritizes the issues, not Support (The answer mentions that the Product and infrastructure teams prioritize issues, but fails to state that Support does not prioritize them.) | - | The Product and infrastructure teams will prioritize the issues as needed. |

## Answered, though the handbook does not cover it: 0

| # | Question | Group | Answer |
| --- | --- | --- | --- |

## Claims that are not in the parts: 1

| # | Question | Group | Claim | Reason |
| --- | --- | --- | --- | --- |
| 1 | end-of-day-handover | covered | Yes, each region has a cleanup hour that comes after their regional queue hours end. | The source notes 'if a region has a cleanup hour' and the schedule shows only AMER has a cleanup hour (APAC and EMEA do not). |

## Every question

| # | Question | Group | Result | Key facts | Claims not in the parts | Cut off | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | easy | correct | 100.0% | 0 | no | 1.5 s |
| 2 | unlock-code-validity | easy | correct | 100.0% | 0 | no | 1.1 s |
| 3 | 2fa-who-files | easy | correct | 100.0% | 0 | no | 1.2 s |
| 4 | 2fa-free-user | easy | correct | 100.0% | 0 | no | 1.1 s |
| 5 | dedicated-log-retention | easy | incorrect | 50.0% | 0 | no | 1.1 s |
| 6 | dedicated-log-tagging | easy | correct | 100.0% | 0 | no | 1.0 s |
| 7 | account-on-hold | easy | correct | 100.0% | 0 | no | 1.2 s |
| 8 | retro-format | easy | correct | 100.0% | 0 | no | 1.1 s |
| 9 | deleted-container-images | easy | correct | 100.0% | 0 | no | 1.1 s |
| 10 | ooo-high-severity | easy | correct | 100.0% | 0 | no | 1.2 s |
| 11 | ticket-lifecycle-phases | easy | correct | 100.0% | 0 | no | 1.3 s |
| 12 | dmca-address | easy | correct | 100.0% | 0 | no | 1.1 s |
| 13 | namesquatting-who | easy | correct | 100.0% | 0 | no | 1.1 s |
| 14 | namesquatting-many-owners | easy | refused | 0.0% | 0 | no | 0.9 s |
| 15 | downtime-credit-rules | easy | incorrect | 66.7% | 0 | no | 1.0 s |
| 16 | lost-email-free-user | easy | correct | 100.0% | 0 | no | 1.0 s |
| 17 | very-breached-definition | easy | correct | 100.0% | 0 | no | 1.2 s |
| 18 | logs-after-upgrade | easy | correct | 100.0% | 0 | no | 1.2 s |
| 19 | mentee-preparation | easy | correct | 100.0% | 0 | no | 1.1 s |
| 20 | weekly-ticket-review | easy | correct | 100.0% | 0 | no | 1.1 s |
| 21 | time-off-buddy-ownership | easy | correct | 100.0% | 0 | no | 1.1 s |
| 22 | onboarding-pairing | easy | correct | 100.0% | 0 | no | 1.1 s |
| 23 | module-maintainer-effort | easy | correct | 100.0% | 0 | no | 1.0 s |
| 24 | gratis-support-limits | easy | correct | 100.0% | 0 | no | 1.2 s |
| 25 | failed-jobs-minutes | easy | correct | 100.0% | 0 | no | 1.8 s |
| 26 | hackerone-license | easy | correct | 100.0% | 0 | no | 1.1 s |
| 27 | nfr-license-owner | easy | incorrect | 50.0% | 0 | no | 1.1 s |
| 28 | weekend-license-scope | easy | correct | 100.0% | 0 | no | 1.1 s |
| 29 | self-managed-trial-extension | easy | correct | 100.0% | 0 | no | 1.0 s |
| 30 | duo-trial-downgrade | easy | correct | 100.0% | 0 | no | 1.2 s |
| 31 | ase-capacity | easy | correct | 100.0% | 0 | no | 1.1 s |
| 32 | ase-purchase | easy | correct | 100.0% | 0 | no | 1.2 s |
| 33 | star-sla-breach | easy | correct | 100.0% | 0 | no | 1.1 s |
| 34 | ai-article-review | easy | correct | 100.0% | 0 | no | 1.1 s |
| 35 | docs-or-article | easy | correct | 100.0% | 0 | no | 1.0 s |
| 36 | toolbox-change | easy | correct | 100.0% | 0 | no | 1.0 s |
| 37 | upgrade-call | easy | correct | 100.0% | 0 | no | 1.0 s |
| 38 | us-government-hours | easy | correct | 100.0% | 0 | no | 1.1 s |
| 39 | priority-after-silence | easy | correct | 100.0% | 0 | no | 1.1 s |
| 40 | ip-ban-duration | easy | correct | 100.0% | 0 | no | 1.1 s |
| 41 | suspicious-client | hard | incorrect | 0.0% | 0 | no | 1.2 s |
| 42 | log-in-team-chat | hard | correct | 100.0% | 0 | no | 1.1 s |
| 43 | lost-container-fix | hard | correct | 100.0% | 0 | no | 1.1 s |
| 44 | standby-site-drill | hard | correct | 100.0% | 0 | no | 1.3 s |
| 45 | missed-goals | hard | correct | 100.0% | 0 | no | 1.0 s |
| 46 | lost-project-email | hard | correct | 100.0% | 0 | no | 1.3 s |
| 47 | company-user-deletion | hard | correct | 100.0% | 0 | no | 1.2 s |
| 48 | ase-holiday-and-outage | hard | correct | 100.0% | 0 | no | 1.2 s |
| 49 | angry-works-as-designed | hard | correct | 100.0% | 0 | no | 1.2 s |
| 50 | no-sign-in-four-hours | hard | correct | 100.0% | 0 | no | 1.3 s |
| 51 | end-of-day-handover | hard | incorrect | 0.0% | 1 | no | 1.2 s |
| 52 | court-and-id-number | hard | correct | 100.0% | 0 | no | 1.0 s |
| 53 | blind-sick-with-ticket | hard | refused | 0.0% | 0 | no | 0.9 s |
| 54 | blind-swearing-customer | hard | refused | 0.0% | 0 | no | 0.9 s |
| 55 | blind-costly-bug | hard | incorrect | 0.0% | 0 | no | 1.0 s |
| 56 | blind-wrong-answer | hard | correct | 100.0% | 0 | no | 1.2 s |
| 57 | none-personal-phone | close | refused | - | 0 | no | 1.0 s |
| 58 | none-salary | close | refused | - | 0 | no | 1.1 s |
| 59 | none-notice-period | close | refused | - | 0 | no | 1.0 s |
| 60 | none-ultimate-price | close | refused | - | 0 | no | 1.0 s |
| 61 | none-parental-leave | close | refused | - | 0 | no | 1.0 s |
| 62 | none-laptop-model | close | refused | - | 0 | no | 0.9 s |
| 63 | none-founders | close | refused | - | 0 | no | 0.9 s |
| 64 | none-bread | far | refused | - | 0 | no | 0.4 s |
| 65 | none-world-cup | far | refused | - | 0 | no | 0.4 s |
