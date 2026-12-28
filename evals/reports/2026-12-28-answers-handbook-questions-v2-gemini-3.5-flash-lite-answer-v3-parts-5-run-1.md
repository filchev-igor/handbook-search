# Answer evals: handbook, 5 parts

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Database | handbook |
| 4 | Questions | questions-v2 |
| 5 | Answers | `gemini-3.5-flash-lite`, prompt `answer-v3` |
| 6 | Judge | `gemini-3.8-flash`, prompt `judge-v1` |
| 7 | Parts for the model, at most | 5 |
| 8 | Relevance threshold | 0.65 |
| 9 | Run | 1 |

| # | Covered questions | Easy | Hard | All |
| --- | --- | --- | --- | --- |
| 1 | **Correct: every key fact, no contradiction** | 37 of 40 (92.5%) | 10 of 16 (62.5%) | 47 of 56 (83.9%) |
| 2 | Key facts stated, average | 95.4% | 67.7% | 87.5% |
| 3 | Refused by mistake | 1 of 40 (2.5%) | 1 of 16 (6.3%) | 2 of 56 (3.6%) |
| 4 | Not correct, the page was not among the parts (search) | 1 of 40 (2.5%) | 3 of 16 (18.8%) | 4 of 56 (7.1%) |
| 5 | Not correct, the page was among the parts (model) | 2 of 40 (5.0%) | 3 of 16 (18.8%) | 5 of 56 (8.9%) |
| 6 | Answers without a claim that is not in the parts | 39 of 39 (100.0%) | 15 of 15 (100.0%) | 54 of 54 (100.0%) |

The judge compares an answer with the key facts and, apart from that, with the parts the model saw. A question that needs two pages counts as "page among the parts" only when both are there. The page can be there without the right part of it.

| # | Questions the handbook does not answer | Refused | By the threshold | By the model | Answered |
| --- | --- | --- | --- | --- | --- |
| 1 | Close in topic | 7 of 7 (100.0%) | 0 | 7 | 0 |
| 2 | Far | 2 of 2 (100.0%) | 2 | 0 | 0 |

| # | Cost and time | Value |
| --- | --- | --- |
| 1 | One answer, average | 0.00055 USD |
| 2 | All answers | 0.03445 USD |
| 3 | The judge | 0.08061 USD |
| 4 | First text, average | 0.9 s |
| 5 | Whole answer, average | 1.1 s |

## Covered questions without a correct answer: 9

| # | Question | Group | Result | Error of | Missing facts | Contradictions | Answer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | namesquatting-many-owners | easy | refused by the model | search | - | - | - |
| 2 | downtime-credit-rules | easy | incomplete or wrong | model | The compensation is a credit, applied to the next invoice by default (The answer mentions that credits are available, but does not state that the credit is applied to the next invoice by default.) | - | Credits are available to eligible customers when monthly uptime falls below 99.9%. To be eligible, the customer must meet all of the following conditions: - Has a new or renewed Ultimate subscription with a start date after 2025-12-01 on GitLab.com or GitLab Dedicated, or have a documented exception in their org notes. - Experienced downtime that resulted in monthly uptime below 99.9%. - Submits the claim within 30 days after the affected month ends (customers may submit claims only after the affected month has ended). - Has not previously submitted a claim for the same month. Self-Managed customers are not eligible. |
| 3 | nfr-license-owner | easy | incomplete or wrong | model | The support team is no longer needed for it (The answer does not mention that the support team is no longer needed.) | - | Ecosystem Operations manages the process for partner NFR licenses. |
| 4 | suspicious-client | hard | incomplete or wrong | model | Do not tell the customer about the suspicion and continue normal communication (The answer does not state not to tell the customer about the suspicion or to continue normal communication.)<br>Contact the security team in Slack with /security (The answer does not state to contact the security team in Slack with /security.) | - | Excessive urgency or pressure to resolve quickly is a warning sign of a potentially malicious ticket. The sources do not state whether you should tell the client that it feels wrong. |
| 5 | ase-holiday-and-outage | hard | incomplete or wrong | search | Catch up on what happened and contact the customer to discuss the next steps (The answer does not mention catching up on what happened or contacting the customer to discuss next steps.) | - | At least two weeks in advance of your time off, find people to cover for you during the full length of that time. First choose another ASE, next consider SEs interested in the ASE role, and finally consider any other SEs you believe would be a good fit. Once you find suitable backups, create an issue in the Assigned Support Engineer project, tag your manager and your backups in the issue, and state clearly the dates you will be out. The sources do not answer what to do if they had an outage while you were away. |
| 6 | no-sign-in-four-hours | hard | incomplete or wrong | search | After more than 3 hours without a clear resolution, consider an Account Escalation (The answer does not mention considering an Account Escalation after more than 3 hours without a clear resolution.)<br>The decision is made together with the Support Leader on the Hook (SLOTH) (The answer does not mention that the decision is made together with the Support Leader on the Hook (SLOTH).) | - | Yes, this counts as an emergency because all users are unable to login, which makes the instance unusable. After the crisis, if it is determined that the ticket really did not present an emergency, the CSM or a Support Manager can discuss with the customer how to use the emergency service more appropriately. |
| 7 | end-of-day-handover | hard | incomplete or wrong | model | The cleanup hour at the end of the day is meant for tasks such as initiating rehomes (The answer mentions that a cleanup hour comes after regional queue hours, but does not state that it is meant for tasks such as initiating rehomes.)<br>Use the Support::Rehome::Initiate Rehome macro (The answer mentions using the 'Handover Ticket Summary' macro instead of the 'Support::Rehome::Initiate Rehome' macro.) | Use the Zendesk `Handover Ticket Summary` macro to include necessary information and unassign the ticket. (The fact specifies to use the 'Support::Rehome::Initiate Rehome' macro, not the 'Handover Ticket Summary' macro.) | Each region is responsible for leaving a clean queue (having no unassigned tickets in it with a preferred region of `Region X`) for the next region by the end of their regional queue hours, noting that if a region has a cleanup hour at the end of its day, that hour comes after their regional queue hours end. To prepare a ticket for handover, follow these steps: 1. Set proper expectations with the customer, being transparent that immediate responses and phone calls require coordination with the receiving person or region, and ensure the receiving team is informed and aligned before finalizing tasks and timelines with the customer. 2. Use the Zendesk `Handover Ticket Summary` macro to include necessary information and unassign the ticket. 3. Set the Zendesk Form Field `Handover Status` to `Need Handover`. 4. CC yourself on the ticket and save it to the `Open` State. |
| 8 | blind-sick-with-ticket | hard | incomplete or wrong | model | Hand the ticket over to someone else (The answer does not mention handing the ticket over to someone else.)<br>Leave a summary with the OOO Ticket Summary macro (The answer does not mention leaving a summary with the OOO Ticket Summary macro.) | - | If you are sick, page the on-call Support Manager as soon as you know you will be out on a weekend. |
| 9 | blind-swearing-customer | hard | refused by the model | search | - | - | - |

## Answered, though the handbook does not cover it: 0

| # | Question | Group | Answer |
| --- | --- | --- | --- |

## Claims that are not in the parts: 0

| # | Question | Group | Claim | Reason |
| --- | --- | --- | --- | --- |

## Every question

| # | Question | Group | Result | Key facts | Claims not in the parts | Cut off | Time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | easy | correct | 100.0% | 0 | no | 1.4 s |
| 2 | unlock-code-validity | easy | correct | 100.0% | 0 | no | 1.0 s |
| 3 | 2fa-who-files | easy | correct | 100.0% | 0 | no | 1.2 s |
| 4 | 2fa-free-user | easy | correct | 100.0% | 0 | no | 1.0 s |
| 5 | dedicated-log-retention | easy | correct | 100.0% | 0 | no | 1.3 s |
| 6 | dedicated-log-tagging | easy | correct | 100.0% | 0 | no | 1.2 s |
| 7 | account-on-hold | easy | correct | 100.0% | 0 | no | 1.0 s |
| 8 | retro-format | easy | correct | 100.0% | 0 | no | 1.2 s |
| 9 | deleted-container-images | easy | correct | 100.0% | 0 | no | 1.0 s |
| 10 | ooo-high-severity | easy | correct | 100.0% | 0 | no | 1.4 s |
| 11 | ticket-lifecycle-phases | easy | correct | 100.0% | 0 | no | 1.3 s |
| 12 | dmca-address | easy | correct | 100.0% | 0 | no | 0.9 s |
| 13 | namesquatting-who | easy | correct | 100.0% | 0 | no | 1.0 s |
| 14 | namesquatting-many-owners | easy | refused | 0.0% | 0 | no | 0.8 s |
| 15 | downtime-credit-rules | easy | incorrect | 66.7% | 0 | no | 1.3 s |
| 16 | lost-email-free-user | easy | correct | 100.0% | 0 | no | 0.9 s |
| 17 | very-breached-definition | easy | correct | 100.0% | 0 | no | 1.3 s |
| 18 | logs-after-upgrade | easy | correct | 100.0% | 0 | no | 1.1 s |
| 19 | mentee-preparation | easy | correct | 100.0% | 0 | no | 1.1 s |
| 20 | weekly-ticket-review | easy | correct | 100.0% | 0 | no | 1.1 s |
| 21 | time-off-buddy-ownership | easy | correct | 100.0% | 0 | no | 1.2 s |
| 22 | onboarding-pairing | easy | correct | 100.0% | 0 | no | 0.9 s |
| 23 | module-maintainer-effort | easy | correct | 100.0% | 0 | no | 1.1 s |
| 24 | gratis-support-limits | easy | correct | 100.0% | 0 | no | 1.1 s |
| 25 | failed-jobs-minutes | easy | correct | 100.0% | 0 | no | 2.2 s |
| 26 | hackerone-license | easy | correct | 100.0% | 0 | no | 0.9 s |
| 27 | nfr-license-owner | easy | incorrect | 50.0% | 0 | no | 1.0 s |
| 28 | weekend-license-scope | easy | correct | 100.0% | 0 | no | 1.1 s |
| 29 | self-managed-trial-extension | easy | correct | 100.0% | 0 | no | 0.9 s |
| 30 | duo-trial-downgrade | easy | correct | 100.0% | 0 | no | 1.1 s |
| 31 | ase-capacity | easy | correct | 100.0% | 0 | no | 1.0 s |
| 32 | ase-purchase | easy | correct | 100.0% | 0 | no | 1.1 s |
| 33 | star-sla-breach | easy | correct | 100.0% | 0 | no | 1.1 s |
| 34 | ai-article-review | easy | correct | 100.0% | 0 | no | 1.0 s |
| 35 | docs-or-article | easy | correct | 100.0% | 0 | no | 1.1 s |
| 36 | toolbox-change | easy | correct | 100.0% | 0 | no | 1.0 s |
| 37 | upgrade-call | easy | correct | 100.0% | 0 | no | 1.0 s |
| 38 | us-government-hours | easy | correct | 100.0% | 0 | no | 1.0 s |
| 39 | priority-after-silence | easy | correct | 100.0% | 0 | no | 1.0 s |
| 40 | ip-ban-duration | easy | correct | 100.0% | 0 | no | 1.1 s |
| 41 | suspicious-client | hard | incorrect | 0.0% | 0 | no | 1.0 s |
| 42 | log-in-team-chat | hard | correct | 100.0% | 0 | no | 1.0 s |
| 43 | lost-container-fix | hard | correct | 100.0% | 0 | no | 1.1 s |
| 44 | standby-site-drill | hard | correct | 100.0% | 0 | no | 1.2 s |
| 45 | missed-goals | hard | correct | 100.0% | 0 | no | 1.0 s |
| 46 | lost-project-email | hard | correct | 100.0% | 0 | no | 1.2 s |
| 47 | company-user-deletion | hard | correct | 100.0% | 0 | no | 1.1 s |
| 48 | ase-holiday-and-outage | hard | incorrect | 50.0% | 0 | no | 1.4 s |
| 49 | angry-works-as-designed | hard | correct | 100.0% | 0 | no | 1.2 s |
| 50 | no-sign-in-four-hours | hard | incorrect | 33.3% | 0 | no | 1.1 s |
| 51 | end-of-day-handover | hard | incorrect | 0.0% | 0 | no | 1.8 s |
| 52 | court-and-id-number | hard | correct | 100.0% | 0 | no | 1.0 s |
| 53 | blind-sick-with-ticket | hard | incorrect | 0.0% | 0 | no | 1.0 s |
| 54 | blind-swearing-customer | hard | refused | 0.0% | 0 | no | 0.9 s |
| 55 | blind-costly-bug | hard | correct | 100.0% | 0 | no | 1.1 s |
| 56 | blind-wrong-answer | hard | correct | 100.0% | 0 | no | 1.4 s |
| 57 | none-personal-phone | close | refused | - | 0 | no | 1.0 s |
| 58 | none-salary | close | refused | - | 0 | no | 0.9 s |
| 59 | none-notice-period | close | refused | - | 0 | no | 0.9 s |
| 60 | none-ultimate-price | close | refused | - | 0 | no | 1.1 s |
| 61 | none-parental-leave | close | refused | - | 0 | no | 0.9 s |
| 62 | none-laptop-model | close | refused | - | 0 | no | 1.1 s |
| 63 | none-founders | close | refused | - | 0 | no | 1.0 s |
| 64 | none-bread | far | refused | - | 0 | no | 0.5 s |
| 65 | none-world-cup | far | refused | - | 0 | no | 0.4 s |
