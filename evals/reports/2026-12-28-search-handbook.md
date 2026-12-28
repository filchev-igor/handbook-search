# Search evals: handbook

| # | Run | Value |
| --- | --- | --- |
| 1 | Date | 2026-12-28 |
| 2 | Backend | node |
| 3 | Embedding model and text format | `gemini-embedding-2/768/heading-content-v1` |
| 4 | Chunks | 3030 |
| 5 | Questions | questions-v1 |

| # | Metric | Value |
| --- | --- | --- |
| 1 | Covered questions | 40 |
| 2 | Hit rate at 1 | 97.5% |
| 3 | Hit rate at 3 | 97.5% |
| 4 | **Hit rate at 5** | 97.5% |
| 5 | Hit rate at 10 | 97.5% |
| 6 | Hit rate within 2,000 tokens | 97.5% |
| 7 | MRR (top 20) | 0.977 |
| 8 | Tokens of the first 5 parts, average | 968 |
| 9 | Best scores, covered questions | 0.714 to 0.868 |
| 10 | Best scores, not covered, close in topic | 0.653 to 0.750 |
| 11 | Best scores, not covered, far | 0.541 to 0.609 |

Misses at 5: 1

| # | Question | Expected page | Its place | Pages of the first 5 parts |
| --- | --- | --- | --- | --- |
| 1 | An inactive group that a customer wants to have has eight owners. How many of them do we write to? | https://handbook.gitlab.com/handbook/support/workflows/namesquatting_policy/ | 11 | https://handbook.gitlab.com/handbook/support/workflows/account_changes/<br>https://handbook.gitlab.com/handbook/support/workflows/sending_notices/<br>https://handbook.gitlab.com/handbook/support/license-and-renewals/workflows/customersdot/associating_purchases/ |

| # | Question | Group | Rank | Best score | Tokens of 5 parts |
| --- | --- | --- | --- | --- | --- |
| 1 | lock-with-2fa | covered | 1 | 0.765 | 1459 |
| 2 | unlock-code-validity | covered | 1 | 0.762 | 729 |
| 3 | 2fa-who-files | covered | 1 | 0.753 | 821 |
| 4 | 2fa-free-user | covered | 1 | 0.805 | 1366 |
| 5 | dedicated-log-retention | covered | 1 | 0.840 | 1139 |
| 6 | dedicated-log-tagging | covered | 1 | 0.846 | 851 |
| 7 | account-on-hold | covered | 1 | 0.767 | 771 |
| 8 | retro-format | covered | 1 | 0.796 | 1274 |
| 9 | deleted-container-images | covered | 1 | 0.806 | 730 |
| 10 | ooo-high-severity | covered | 1 | 0.848 | 857 |
| 11 | ticket-lifecycle-phases | covered | 1 | 0.811 | 1145 |
| 12 | dmca-address | covered | 1 | 0.769 | 508 |
| 13 | namesquatting-who | covered | 1 | 0.737 | 1337 |
| 14 | namesquatting-many-owners | covered | 11 | 0.714 | 1362 |
| 15 | downtime-credit-rules | covered | 1 | 0.832 | 1415 |
| 16 | lost-email-free-user | covered | 1 | 0.809 | 804 |
| 17 | very-breached-definition | covered | 1 | 0.868 | 678 |
| 18 | logs-after-upgrade | covered | 1 | 0.770 | 902 |
| 19 | mentee-preparation | covered | 1 | 0.722 | 946 |
| 20 | weekly-ticket-review | covered | 1 | 0.823 | 1392 |
| 21 | time-off-buddy-ownership | covered | 1 | 0.855 | 681 |
| 22 | onboarding-pairing | covered | 1 | 0.791 | 893 |
| 23 | module-maintainer-effort | covered | 1 | 0.825 | 834 |
| 24 | gratis-support-limits | covered | 1 | 0.822 | 873 |
| 25 | failed-jobs-minutes | covered | 1 | 0.837 | 1164 |
| 26 | hackerone-license | covered | 1 | 0.724 | 936 |
| 27 | nfr-license-owner | covered | 1 | 0.808 | 996 |
| 28 | weekend-license-scope | covered | 1 | 0.847 | 831 |
| 29 | self-managed-trial-extension | covered | 1 | 0.814 | 1060 |
| 30 | duo-trial-downgrade | covered | 1 | 0.850 | 603 |
| 31 | ase-capacity | covered | 1 | 0.836 | 1088 |
| 32 | ase-purchase | covered | 1 | 0.794 | 698 |
| 33 | star-sla-breach | covered | 1 | 0.787 | 1196 |
| 34 | ai-article-review | covered | 1 | 0.779 | 813 |
| 35 | docs-or-article | covered | 1 | 0.764 | 996 |
| 36 | toolbox-change | covered | 1 | 0.849 | 1067 |
| 37 | upgrade-call | covered | 1 | 0.784 | 584 |
| 38 | us-government-hours | covered | 1 | 0.849 | 1050 |
| 39 | priority-after-silence | covered | 1 | 0.812 | 963 |
| 40 | ip-ban-duration | covered | 1 | 0.790 | 898 |
| 41 | none-salary | close | - | 0.750 | 1044 |
| 42 | none-notice-period | close | - | 0.708 | 983 |
| 43 | none-ultimate-price | close | - | 0.689 | 812 |
| 44 | none-parental-leave | close | - | 0.702 | 1175 |
| 45 | none-laptop-model | close | - | 0.725 | 1509 |
| 46 | none-founders | close | - | 0.653 | 740 |
| 47 | none-bread | far | - | 0.609 | 885 |
| 48 | none-world-cup | far | - | 0.541 | 1155 |
