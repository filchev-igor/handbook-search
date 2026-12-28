# Search evals: handbook_content_only

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Embedding model and text format | `gemini-embedding-2/768/content-v1` |
| 4 | Chunks | 3030 |
| 5 | Questions | questions-v2 |

| # | Metric | Easy | Hard | All |
| --- | --- | --- | --- | --- |
| 1 | Covered questions | 40 | 16 | 56 |
| 2 | Hit rate at 1 | 90.0% | 50.0% | 78.6% |
| 3 | Hit rate at 3 | 97.5% | 81.3% | 92.9% |
| 4 | **Hit rate at 5** | 97.5% | 87.5% | 94.6% |
| 5 | Hit rate at 10 | 97.5% | 100.0% | 98.2% |
| 6 | Hit rate within 2,000 tokens | 97.5% | 100.0% | 98.2% |
| 7 | MRR (top 20) | 0.938 | 0.656 | 0.857 |
| 8 | Tokens of the first 5 parts, average | 918 | 905 | 914 |

A question whose answer is on two pages is a hit only when both are found; its place is that of the last one.

| # | Group | Best scores |
| --- | --- | --- |
| 1 | Covered questions | 0.676 to 0.858 |
| 2 | Not covered, close in topic | 0.651 to 0.742 |
| 3 | Not covered, far | 0.560 to 0.614 |

Misses at 5: 3

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |
| 1 | An inactive group that a customer wants to have has eight owners. How many of them do we write to? | https://handbook.gitlab.com/handbook/support/workflows/namesquatting_policy/ | not in the first 20 | https://handbook.gitlab.com/handbook/support/workflows/account_changes/<br>https://handbook.gitlab.com/handbook/support/workflows/internal_requests/<br>https://handbook.gitlab.com/handbook/support/license-and-renewals/workflows/working_with_sales/ |
| 2 | Nobody at the client can sign in, and we have been on the call for four hours. Does it count as an emergency, and what comes next? | https://handbook.gitlab.com/handbook/support/workflows/emergency_exception_workflow/<br>https://handbook.gitlab.com/handbook/support/workflows/emergency-to-escalation-process/ | 9 | https://handbook.gitlab.com/handbook/support/workflows/emergency_exception_workflow/<br>https://handbook.gitlab.com/handbook/support/internal-support/<br>https://handbook.gitlab.com/handbook/support/workflows/customer_emergencies_workflows/ |
| 3 | My day is ending and I hold a ticket from another part of the world. Is there time set aside for passing it on, and how do I do it? | https://handbook.gitlab.com/handbook/support/workflows/regions/cross_region/<br>https://handbook.gitlab.com/handbook/support/workflows/ticket-transfers/ | 7 | https://handbook.gitlab.com/handbook/support/workflows/high-priority-all-regions-tickets-workflow/<br>https://handbook.gitlab.com/handbook/support/workflows/ticket-transfers/<br>https://handbook.gitlab.com/handbook/support/workflows/working-on-tickets/<br>https://handbook.gitlab.com/handbook/support/support-time-off-buddies/ |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | easy | 1 | 0.754 | 1071 |
| 2 | unlock-code-validity | easy | 1 | 0.745 | 941 |
| 3 | 2fa-who-files | easy | 1 | 0.766 | 962 |
| 4 | 2fa-free-user | easy | 1 | 0.814 | 1223 |
| 5 | dedicated-log-retention | easy | 1 | 0.828 | 1258 |
| 6 | dedicated-log-tagging | easy | 1 | 0.858 | 644 |
| 7 | account-on-hold | easy | 1 | 0.772 | 561 |
| 8 | retro-format | easy | 1 | 0.764 | 1114 |
| 9 | deleted-container-images | easy | 1 | 0.789 | 985 |
| 10 | ooo-high-severity | easy | 1 | 0.828 | 989 |
| 11 | ticket-lifecycle-phases | easy | 1 | 0.803 | 1172 |
| 12 | dmca-address | easy | 1 | 0.759 | 508 |
| 13 | namesquatting-who | easy | 1 | 0.737 | 1337 |
| 14 | namesquatting-many-owners | easy | not found | 0.721 | 1178 |
| 15 | downtime-credit-rules | easy | 1 | 0.844 | 1244 |
| 16 | lost-email-free-user | easy | 1 | 0.796 | 804 |
| 17 | very-breached-definition | easy | 1 | 0.858 | 651 |
| 18 | logs-after-upgrade | easy | 1 | 0.775 | 692 |
| 19 | mentee-preparation | easy | 2 | 0.736 | 535 |
| 20 | weekly-ticket-review | easy | 1 | 0.836 | 1266 |
| 21 | time-off-buddy-ownership | easy | 1 | 0.848 | 681 |
| 22 | onboarding-pairing | easy | 1 | 0.789 | 981 |
| 23 | module-maintainer-effort | easy | 1 | 0.777 | 742 |
| 24 | gratis-support-limits | easy | 1 | 0.817 | 976 |
| 25 | failed-jobs-minutes | easy | 1 | 0.851 | 988 |
| 26 | hackerone-license | easy | 1 | 0.734 | 987 |
| 27 | nfr-license-owner | easy | 1 | 0.803 | 725 |
| 28 | weekend-license-scope | easy | 1 | 0.828 | 831 |
| 29 | self-managed-trial-extension | easy | 2 | 0.795 | 751 |
| 30 | duo-trial-downgrade | easy | 1 | 0.842 | 529 |
| 31 | ase-capacity | easy | 1 | 0.801 | 1232 |
| 32 | ase-purchase | easy | 2 | 0.779 | 594 |
| 33 | star-sla-breach | easy | 1 | 0.804 | 978 |
| 34 | ai-article-review | easy | 1 | 0.801 | 919 |
| 35 | docs-or-article | easy | 1 | 0.780 | 969 |
| 36 | toolbox-change | easy | 1 | 0.839 | 1048 |
| 37 | upgrade-call | easy | 1 | 0.799 | 824 |
| 38 | us-government-hours | easy | 1 | 0.855 | 1038 |
| 39 | priority-after-silence | easy | 1 | 0.807 | 698 |
| 40 | ip-ban-duration | easy | 1 | 0.779 | 1103 |
| 41 | suspicious-client | hard | 1 | 0.684 | 450 |
| 42 | log-in-team-chat | hard | 3 | 0.732 | 1357 |
| 43 | lost-container-fix | hard | 1 | 0.693 | 631 |
| 44 | standby-site-drill | hard | 1 | 0.725 | 607 |
| 45 | missed-goals | hard | 1 | 0.700 | 696 |
| 46 | lost-project-email | hard | 1 | 0.676 | 933 |
| 47 | company-user-deletion | hard | 1 | 0.730 | 1227 |
| 48 | ase-holiday-and-outage | hard | 3 | 0.742 | 633 |
| 49 | angry-works-as-designed | hard | 2 | 0.734 | 1028 |
| 50 | no-sign-in-four-hours | hard | 9 | 0.794 | 1070 |
| 51 | end-of-day-handover | hard | 7 | 0.733 | 1023 |
| 52 | court-and-id-number | hard | 3 | 0.733 | 1124 |
| 53 | blind-sick-with-ticket | hard | 1 | 0.784 | 813 |
| 54 | blind-swearing-customer | hard | 2 | 0.701 | 1026 |
| 55 | blind-costly-bug | hard | 1 | 0.751 | 1070 |
| 56 | blind-wrong-answer | hard | 4 | 0.787 | 791 |
| 57 | none-personal-phone | close | - | 0.715 | 614 |
| 58 | none-salary | close | - | 0.742 | 1025 |
| 59 | none-notice-period | close | - | 0.726 | 638 |
| 60 | none-ultimate-price | close | - | 0.704 | 851 |
| 61 | none-parental-leave | close | - | 0.699 | 601 |
| 62 | none-laptop-model | close | - | 0.733 | 640 |
| 63 | none-founders | close | - | 0.651 | 1270 |
| 64 | none-bread | far | - | 0.614 | 495 |
| 65 | none-world-cup | far | - | 0.560 | 267 |
