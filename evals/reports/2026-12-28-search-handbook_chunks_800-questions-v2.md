# Search evals: handbook_chunks_800

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Embedding model and text format | `gemini-embedding-2/768/heading-content-v1` |
| 4 | Chunks | 2137 |
| 5 | Questions | questions-v2 |

| # | Metric | Easy | Hard | All |
| --- | --- | --- | --- | --- |
| 1 | Covered questions | 40 | 16 | 56 |
| 2 | Hit rate at 1 | 95.0% | 50.0% | 82.1% |
| 3 | Hit rate at 3 | 97.5% | 62.5% | 87.5% |
| 4 | **Hit rate at 5** | 100.0% | 75.0% | 92.9% |
| 5 | Hit rate at 10 | 100.0% | 87.5% | 96.4% |
| 6 | Hit rate within 2,000 tokens | 100.0% | 81.3% | 94.6% |
| 7 | MRR (top 20) | 0.965 | 0.601 | 0.861 |
| 8 | Tokens of the first 5 parts, average | 1404 | 1329 | 1383 |

A question whose answer is on two pages is a hit only when both are found; its place is that of the last one.

| # | Group | Best scores |
| --- | --- | --- |
| 1 | Covered questions | 0.652 to 0.862 |
| 2 | Not covered, close in topic | 0.652 to 0.750 |
| 3 | Not covered, far | 0.541 to 0.604 |

Misses at 5: 4

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |
| 1 | A client insists that we sign in to their own server and keeps rushing us. It feels wrong. Do I tell them so? | https://handbook.gitlab.com/handbook/support/workflows/malicious_ticket/ | 14 | https://handbook.gitlab.com/handbook/support/workflows/feedbacks_and_complaints/<br>https://handbook.gitlab.com/handbook/support/workflows/sending_notices/<br>https://handbook.gitlab.com/handbook/support/workflows/dedicated_cmoc/<br>https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/ase-workflows-and-standards/introductory-meeting/<br>https://handbook.gitlab.com/handbook/support/workflows/customer_calls/ |
| 2 | During an outage, may I paste a piece of the client's server log into the team chat? | https://handbook.gitlab.com/handbook/support/workflows/data_handling/ | not in the first 20 | https://handbook.gitlab.com/handbook/support/workflows/dedicated/<br>https://handbook.gitlab.com/handbook/support/workflows/dedicated_logs/<br>https://handbook.gitlab.com/handbook/support/workflows/log_requests/<br>https://handbook.gitlab.com/handbook/support/workflows/usgovernment_tickets/ |
| 3 | I am the named engineer of a client. How early do I find a substitute for my holiday, and what do I do if they had an outage while I was away? | https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/ase-workflows-and-standards/planning-pto-as-ase/<br>https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/emergencies/ | 10 | https://handbook.gitlab.com/handbook/support/enhanced-support-offerings/offering-assigned-support-engineer/ase-workflows-and-standards/planning-pto-as-ase/<br>https://handbook.gitlab.com/handbook/support/support-time-off/ |
| 4 | Nobody at the client can sign in, and we have been on the call for four hours. Does it count as an emergency, and what comes next? | https://handbook.gitlab.com/handbook/support/workflows/emergency_exception_workflow/<br>https://handbook.gitlab.com/handbook/support/workflows/emergency-to-escalation-process/ | 6 | https://handbook.gitlab.com/handbook/support/workflows/emergency_exception_workflow/<br>https://handbook.gitlab.com/handbook/support/workflows/customer_emergencies_workflows/<br>https://handbook.gitlab.com/handbook/support/workflows/usgovernment_oncall/ |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | easy | 1 | 0.756 | 1785 |
| 2 | unlock-code-validity | easy | 1 | 0.748 | 1497 |
| 3 | 2fa-who-files | easy | 1 | 0.753 | 920 |
| 4 | 2fa-free-user | easy | 1 | 0.805 | 1639 |
| 5 | dedicated-log-retention | easy | 1 | 0.840 | 1139 |
| 6 | dedicated-log-tagging | easy | 1 | 0.809 | 1104 |
| 7 | account-on-hold | easy | 1 | 0.755 | 1228 |
| 8 | retro-format | easy | 1 | 0.793 | 1490 |
| 9 | deleted-container-images | easy | 1 | 0.806 | 1042 |
| 10 | ooo-high-severity | easy | 1 | 0.822 | 1373 |
| 11 | ticket-lifecycle-phases | easy | 1 | 0.811 | 1570 |
| 12 | dmca-address | easy | 1 | 0.761 | 1152 |
| 13 | namesquatting-who | easy | 1 | 0.737 | 1786 |
| 14 | namesquatting-many-owners | easy | 4 | 0.714 | 1779 |
| 15 | downtime-credit-rules | easy | 1 | 0.847 | 2190 |
| 16 | lost-email-free-user | easy | 1 | 0.809 | 1128 |
| 17 | very-breached-definition | easy | 1 | 0.862 | 1003 |
| 18 | logs-after-upgrade | easy | 1 | 0.770 | 1060 |
| 19 | mentee-preparation | easy | 1 | 0.722 | 1818 |
| 20 | weekly-ticket-review | easy | 1 | 0.826 | 1614 |
| 21 | time-off-buddy-ownership | easy | 1 | 0.823 | 1062 |
| 22 | onboarding-pairing | easy | 1 | 0.791 | 1779 |
| 23 | module-maintainer-effort | easy | 1 | 0.825 | 1023 |
| 24 | gratis-support-limits | easy | 1 | 0.821 | 1360 |
| 25 | failed-jobs-minutes | easy | 1 | 0.836 | 2248 |
| 26 | hackerone-license | easy | 1 | 0.724 | 1051 |
| 27 | nfr-license-owner | easy | 1 | 0.808 | 1903 |
| 28 | weekend-license-scope | easy | 1 | 0.836 | 1779 |
| 29 | self-managed-trial-extension | easy | 1 | 0.814 | 1202 |
| 30 | duo-trial-downgrade | easy | 1 | 0.805 | 1162 |
| 31 | ase-capacity | easy | 1 | 0.836 | 1679 |
| 32 | ase-purchase | easy | 1 | 0.782 | 1112 |
| 33 | star-sla-breach | easy | 1 | 0.779 | 1724 |
| 34 | ai-article-review | easy | 1 | 0.779 | 1050 |
| 35 | docs-or-article | easy | 1 | 0.764 | 1264 |
| 36 | toolbox-change | easy | 1 | 0.832 | 1264 |
| 37 | upgrade-call | easy | 3 | 0.750 | 1249 |
| 38 | us-government-hours | easy | 1 | 0.849 | 1202 |
| 39 | priority-after-silence | easy | 1 | 0.812 | 1134 |
| 40 | ip-ban-duration | easy | 1 | 0.790 | 1600 |
| 41 | suspicious-client | hard | 14 | 0.652 | 1118 |
| 42 | log-in-team-chat | hard | not found | 0.707 | 1641 |
| 43 | lost-container-fix | hard | 1 | 0.675 | 1071 |
| 44 | standby-site-drill | hard | 1 | 0.696 | 1136 |
| 45 | missed-goals | hard | 1 | 0.691 | 1553 |
| 46 | lost-project-email | hard | 1 | 0.667 | 1413 |
| 47 | company-user-deletion | hard | 1 | 0.716 | 1975 |
| 48 | ase-holiday-and-outage | hard | 10 | 0.727 | 1016 |
| 49 | angry-works-as-designed | hard | 2 | 0.746 | 1429 |
| 50 | no-sign-in-four-hours | hard | 6 | 0.764 | 1190 |
| 51 | end-of-day-handover | hard | 3 | 0.725 | 1400 |
| 52 | court-and-id-number | hard | 4 | 0.760 | 1202 |
| 53 | blind-sick-with-ticket | hard | 1 | 0.792 | 1567 |
| 54 | blind-swearing-customer | hard | 5 | 0.708 | 1017 |
| 55 | blind-costly-bug | hard | 1 | 0.745 | 1246 |
| 56 | blind-wrong-answer | hard | 1 | 0.784 | 1290 |
| 57 | none-personal-phone | close | - | 0.687 | 1571 |
| 58 | none-salary | close | - | 0.750 | 1044 |
| 59 | none-notice-period | close | - | 0.708 | 2304 |
| 60 | none-ultimate-price | close | - | 0.698 | 1306 |
| 61 | none-parental-leave | close | - | 0.706 | 1930 |
| 62 | none-laptop-model | close | - | 0.725 | 2347 |
| 63 | none-founders | close | - | 0.652 | 1396 |
| 64 | none-bread | far | - | 0.604 | 1282 |
| 65 | none-world-cup | far | - | 0.541 | 1546 |
