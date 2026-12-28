# Search evals: handbook_content_only

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Embedding model and text format | `gemini-embedding-2/768/content-v1` |
| 4 | Chunks | 3030 |
| 5 | Questions | questions-v1 |

| # | Metric | Value |
| --- | --- | --- |
| 1 | Covered questions | 40 |
| 2 | Hit rate at 1 | 90.0% |
| 3 | Hit rate at 3 | 97.5% |
| 4 | **Hit rate at 5** | 97.5% |
| 5 | Hit rate at 10 | 97.5% |
| 6 | Hit rate within 2,000 tokens | 97.5% |
| 7 | MRR (top 20) | 0.938 |
| 8 | Tokens of the first 5 parts, average | 918 |
| 9 | Best scores, covered questions | 0.721 to 0.858 |
| 10 | Best scores, not covered, close in topic | 0.651 to 0.742 |
| 11 | Best scores, not covered, far | 0.560 to 0.614 |

Misses at 5: 1

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |
| 1 | An inactive group that a customer wants to have has eight owners. How many of them do we write to? | https://handbook.gitlab.com/handbook/support/workflows/namesquatting_policy/ | not in the first 20 | https://handbook.gitlab.com/handbook/support/workflows/account_changes/<br>https://handbook.gitlab.com/handbook/support/workflows/internal_requests/<br>https://handbook.gitlab.com/handbook/support/license-and-renewals/workflows/working_with_sales/ |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | covered | 1 | 0.754 | 1071 |
| 2 | unlock-code-validity | covered | 1 | 0.745 | 941 |
| 3 | 2fa-who-files | covered | 1 | 0.766 | 962 |
| 4 | 2fa-free-user | covered | 1 | 0.814 | 1223 |
| 5 | dedicated-log-retention | covered | 1 | 0.828 | 1258 |
| 6 | dedicated-log-tagging | covered | 1 | 0.858 | 644 |
| 7 | account-on-hold | covered | 1 | 0.772 | 561 |
| 8 | retro-format | covered | 1 | 0.764 | 1114 |
| 9 | deleted-container-images | covered | 1 | 0.789 | 985 |
| 10 | ooo-high-severity | covered | 1 | 0.828 | 989 |
| 11 | ticket-lifecycle-phases | covered | 1 | 0.803 | 1172 |
| 12 | dmca-address | covered | 1 | 0.759 | 508 |
| 13 | namesquatting-who | covered | 1 | 0.737 | 1337 |
| 14 | namesquatting-many-owners | covered | not found | 0.721 | 1178 |
| 15 | downtime-credit-rules | covered | 1 | 0.844 | 1244 |
| 16 | lost-email-free-user | covered | 1 | 0.796 | 804 |
| 17 | very-breached-definition | covered | 1 | 0.858 | 651 |
| 18 | logs-after-upgrade | covered | 1 | 0.775 | 692 |
| 19 | mentee-preparation | covered | 2 | 0.736 | 535 |
| 20 | weekly-ticket-review | covered | 1 | 0.836 | 1266 |
| 21 | time-off-buddy-ownership | covered | 1 | 0.848 | 681 |
| 22 | onboarding-pairing | covered | 1 | 0.789 | 981 |
| 23 | module-maintainer-effort | covered | 1 | 0.777 | 742 |
| 24 | gratis-support-limits | covered | 1 | 0.817 | 976 |
| 25 | failed-jobs-minutes | covered | 1 | 0.851 | 988 |
| 26 | hackerone-license | covered | 1 | 0.734 | 987 |
| 27 | nfr-license-owner | covered | 1 | 0.803 | 725 |
| 28 | weekend-license-scope | covered | 1 | 0.828 | 831 |
| 29 | self-managed-trial-extension | covered | 2 | 0.795 | 751 |
| 30 | duo-trial-downgrade | covered | 1 | 0.842 | 529 |
| 31 | ase-capacity | covered | 1 | 0.801 | 1232 |
| 32 | ase-purchase | covered | 2 | 0.779 | 594 |
| 33 | star-sla-breach | covered | 1 | 0.804 | 978 |
| 34 | ai-article-review | covered | 1 | 0.801 | 919 |
| 35 | docs-or-article | covered | 1 | 0.780 | 969 |
| 36 | toolbox-change | covered | 1 | 0.839 | 1048 |
| 37 | upgrade-call | covered | 1 | 0.799 | 824 |
| 38 | us-government-hours | covered | 1 | 0.855 | 1038 |
| 39 | priority-after-silence | covered | 1 | 0.807 | 698 |
| 40 | ip-ban-duration | covered | 1 | 0.779 | 1103 |
| 41 | none-salary | close | - | 0.742 | 1025 |
| 42 | none-notice-period | close | - | 0.726 | 638 |
| 43 | none-ultimate-price | close | - | 0.704 | 851 |
| 44 | none-parental-leave | close | - | 0.699 | 601 |
| 45 | none-laptop-model | close | - | 0.733 | 640 |
| 46 | none-founders | close | - | 0.651 | 1270 |
| 47 | none-bread | far | - | 0.614 | 495 |
| 48 | none-world-cup | far | - | 0.560 | 267 |
